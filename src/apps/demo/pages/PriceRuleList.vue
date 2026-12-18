<template>
  <ListPage
    ref="listRef"
    title="价格管理"
    description="按款式（SPU）+ 规格（SKU）维护所有客户统一销售价，定价只存公式参数，展示价按上金所实时金价实时算出"
    :fields="fields"
    :columns="columns"
    :request="request"
    :row-selectable="(row) => !row.group && row.hasRule"
    selectable
  >
    <template #actions>
      <button class="btn" type="button" @click="exportExcel('价格规则')">导出 Excel</button>
      <button class="btn btn-secondary" type="button" @click="trialVisible = true">售价试算</button>
      <button class="btn btn-secondary" type="button" @click="openBook">溢价规则设置</button>
    </template>
    <template #toolbar>
      <span class="toolbar-tip">
        展示价按上金所实时金价 ¥{{ money(liveGold.price) }}/克 实时算出 ｜ 金价溢价：高于入库成本 {{ percentText(book.riseRatio) }}、低于 {{ percentText(book.fallRatio) }}
      </span>
    </template>
    <template #batch="{ rows, clear }">
      <button class="btn btn-primary" type="button" @click="openBatch(rows, clear)">批量调价</button>
      <button class="btn btn-secondary" type="button" @click="batchEnable(rows, clear)">批量启用</button>
      <button class="btn btn-secondary" type="button" @click="requestBatchStatus(rows, '停用', clear)">批量停用</button>
    </template>

    <!-- 款式规格：SPU 父行 + SKU 子行 -->
    <template #cell-info="{ row }">
      <div v-if="row.group" class="rule-group" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span v-if="row.level > 1" class="tree-branch"></span>
        <img v-if="row.image" class="product-thumb product-thumb-sm" :src="row.image" :alt="row.name" />
        <div class="rule-text">
          <div class="rule-title-line">
            <strong :title="row.name">{{ row.name }}</strong>
            <span class="tag tag-gray">{{ row.skuCount }} 个规格</span>
          </div>
          <span class="code-text">{{ row.spuId }}</span>
        </div>
      </div>
      <div v-else class="rule-info" :style="{ paddingLeft: (row.level - 1) * 18 + 'px' }">
        <span class="tree-branch"></span>
        <div class="rule-text">
          <div class="rule-title-line">
            <strong>{{ row.grams }} 克</strong>
          </div>
          <span class="code-text">{{ row.skuCode }}</span>
        </div>
      </div>
    </template>

    <!-- 工费，行内可编辑 -->
    <template #cell-craft="{ row }">
      <div v-if="!row.group && row.hasRule">
        <InlineNumber :value="row.rule?.craftFee" :text="`¥${money(row.rule?.craftFee)}`" suffix="/克" @save="(value) => saveCraft(row, value)" />
      </div>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>

    <!-- 售价：合计为主，单价为辅 -->
    <template #cell-current="{ row }">
      <div v-if="!row.group && row.hasQuote" class="price-lines">
        <strong class="num">¥{{ money(row.quote?.sale?.saleTotal) }}</strong>
        <small>¥{{ money(row.quote?.sale?.saleUnit, { maxDigits: 0 }) }}/克</small>
      </div>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>

    <!-- 销售成本：合计为主，单克为辅 -->
    <template #cell-cost="{ row }">
      <div v-if="!row.group && row.hasQuote" class="price-lines">
        <strong class="num">¥{{ money(row.quote?.sale?.costTotal) }}</strong>
        <small>¥{{ money(row.quote?.sale?.costUnit) }}/克</small>
      </div>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>

    <!-- 保本成本：刚好覆盖全部成本的售价 -->
    <template #cell-breakeven="{ row }">
      <div v-if="!row.group && row.hasQuote" class="price-lines">
        <strong class="num">¥{{ money(row.quote?.breakevenTotal) }}</strong>
        <small>¥{{ money(row.quote?.breakevenUnit) }}/克</small>
      </div>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>

    <!-- 毛利率 -->
    <template #cell-margin="{ row }">
      <span v-if="!row.group && row.hasQuote" class="num" :class="marginClass(row.quote?.sale?.margin)">{{ marginText(row.quote?.sale?.margin) }}</span>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>

    <!-- 配置状态 -->
    <template #cell-config="{ row }">
      <template v-if="!row.group">
        <StatusTag :status="row.hasRule ? '已配置' : '未配置'" :type="row.hasRule ? 'success' : 'warning'" />
      </template>
    </template>

    <!-- 价格检查：售价 − 销售成本必须大于保底金额，不达标自动停用 -->
    <template #cell-check="{ row }">
      <div v-if="!row.group && row.hasRule && row.check" class="check-cell">
        <StatusTag :status="row.check.pass ? '通过' : '不达标'" :type="row.check.pass ? 'success' : 'danger'" />
        <small v-if="!row.check.pass" class="check-detail">差额 ¥{{ money(row.check.profit) }} ≤ ¥{{ money(row.check.threshold) }}</small>
      </div>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>

    <!-- 价格状态 -->
    <template #cell-status="{ row }">
      <button v-if="!row.group && row.hasRule" class="status-switch" :class="{ 'is-on': row.rule?.status === '启用' }" type="button" @click="requestStatus(row)">
        <span class="status-knob"></span><span class="status-text">{{ row.rule?.status }}</span>
      </button>
      <span v-else-if="!row.group" class="text-muted">—</span>
    </template>

    <!-- 操作：SKU 子行 -->
    <template #cell-actions="{ row }">
      <div v-if="row.group" class="cell-actions">
        <span class="text-muted">—</span>
      </div>
      <div v-else-if="row.hasRule" class="cell-actions">
        <button class="btn btn-text" type="button" @click="openEdit(row)">编辑价格</button>
        <button class="btn btn-text" type="button" @click="openHistory(row)">版本</button>
      </div>
      <div v-else class="cell-actions">
        <span class="text-muted">待配置</span>
      </div>
    </template>
  </ListPage>

  <!-- 编辑统一销售价格 -->
  <ProModal v-model:visible="formVisible" title="编辑 SKU 价格" width="1180px" :confirm-loading="saving" height="min(calc(100vh - 48px), 780px)" @confirm="save">
    <div class="form-stack" v-if="form">
      <div class="sku-brief">
        <span class="text-muted">款式：</span><strong>{{ form.spuName }}</strong>
        <span class="text-muted">规格：</span><strong>{{ form.skuCode }} / {{ form.grams }} 克</strong>
        <span class="text-muted">分类：</span><strong>{{ form.categoryName }}</strong>
        <span class="text-muted">价格编号：</span><code>{{ form.ruleId }}</code>
      </div>

      <div class="sale-form-block">
        <div class="form-section-title">
          销售价格
          <span class="section-hint">版本 {{ form.version }}</span>
        </div>
        <div class="formula-table">
            <span class="ft-label">实时金价<InfoTip text="上金所最新行情价，售价随行情实时波动" /></span>
            <span class="ft-label">金价溢价<InfoTip text="按实时金价与入库成本的差额 × 溢价比例自动算出，涨跌两档比例在「溢价规则设置」里配置" /></span>
            <span class="ft-label">工费<InfoTip text="该规格的加工费，按克计取，可在此直接修改" /></span>
            <span class="ft-label">克重<InfoTip text="该规格的单件克重，来自商品档案，此处不可修改" /></span>
            <span class="ft-label">电商服务费<InfoTip text="每卖出一件收取的平台服务费；勾选「按科目」取销售成本科目的配置值，取消勾选可按本规格单独填写" /></span>
            <span class="ft-label">IT 服务费<InfoTip text="每卖出一件收取的系统服务费；勾选「按科目」取销售成本科目的配置值，取消勾选可按本规格单独填写" /></span>
            <span class="ft-label">税费<InfoTip text="按税前合计 × 税率计提；勾选「按科目」取销售成本科目的税率，取消勾选可按本规格单独填写" /></span>
            <span class="ft-label ft-label-result">售价<InfoTip text="按公式实时算出的单件售价，保存后立即生效并同步商品售价" /></span>

            <div class="ft-cell"><span class="ft-value">¥{{ money(previewQuote?.baseGold || 0) }}<small>/克</small></span></div>
            <div class="ft-cell"><span class="ft-value">¥{{ money(previewQuote?.premiumUnit || 0) }}<small>/克</small></span></div>
            <div class="ft-cell"><UnitInput v-model="form.craftFee" unit="元/克" :min="0" :step="0.1" /></div>
            <div class="ft-cell"><span class="ft-value">{{ form.grams }}<small>克</small></span></div>
            <div class="ft-cell"><UnitInput v-model="form.ecomFee" unit="元/件" :min="0" :step="0.5" :disabled="form.useCostEcom" /></div>
            <div class="ft-cell"><UnitInput v-model="form.itFee" unit="元/件" :min="0" :step="0.5" :disabled="form.useCostIt" /></div>
            <div class="ft-cell"><UnitInput v-model="form.taxRate" unit="%" :min="0" :step="0.1" :disabled="form.useCostTax" /></div>
            <div class="ft-cell ft-cell-result"><span class="ft-value">¥{{ money(previewQuote?.sale?.saleTotal || 0) }}<small>合计</small></span></div>

            <span class="ft-blank"></span>
            <span class="ft-blank"></span>
            <span class="ft-blank"></span>
            <span class="ft-blank"></span>
            <label class="ft-toggle"><input v-model="form.useCostEcom" type="checkbox" @change="applyCostSource('ecomFee')" />按科目</label>
            <label class="ft-toggle"><input v-model="form.useCostIt" type="checkbox" @change="applyCostSource('itFee')" />按科目</label>
            <label class="ft-toggle"><input v-model="form.useCostTax" type="checkbox" @change="applyCostSource('taxRate')" />按科目</label>
            <span class="ft-blank"></span>
          </div>
        <div class="preview-strip">
          <div><span>售价<InfoTip text="当前参数下的单件售价合计，随上方输入实时重算；保存后立即生效并同步商品售价" /></span><strong>{{ previewQuote?.sale ? `¥${money(previewQuote.sale.saleTotal)}` : '—' }}</strong><small>{{ previewQuote?.sale ? `¥${money(previewQuote.sale.saleUnit, { maxDigits: 0 })}/克` : '未配置' }}</small></div>
          <div><span>销售成本<InfoTip text="入库成本 + 销售成本科目的全成本（含保费、运费、电商服务费、IT 服务费、税费等）" /></span><strong>{{ previewQuote?.sale ? `¥${money(previewQuote.sale.costTotal)}` : '—' }}</strong><small>{{ previewQuote?.sale ? `¥${money(previewQuote.sale.costUnit)}/克` : '' }}</small></div>
          <div><span>保本成本<InfoTip text="售价降到该值时，代收款刚好覆盖全部成本；低于该值即亏损" /></span><strong>{{ previewQuote ? `¥${money(previewQuote.breakevenTotal)}` : '—' }}</strong><small>{{ previewQuote ? `¥${money(previewQuote.breakevenUnit)}/克` : '' }}</small></div>
          <div><span>毛利率<InfoTip text="（售价 − 全成本）÷ 售价；低于 8% 黄色预警，亏损显示红色" /></span><strong :class="marginClass(previewQuote?.sale?.margin)">{{ marginText(previewQuote?.sale?.margin) }}</strong><small>{{ previewQuote?.sale ? `毛利 ¥${money(previewQuote.sale.profit)}${previewQuote.sale.belowMin ? ' · 低于最低限价' : ''}` : '' }}</small></div>
          <div><span>税费<InfoTip text="本单预计税费金额 = 税前合计 × 税率" /></span><strong>{{ previewQuote?.sale ? `¥${money(previewQuote.sale.taxTotal)}` : '—' }}</strong><small>{{ previewQuote?.sale ? `${percentText(previewQuote.sale.taxRate)} · 按税前合计计提` : '' }}</small></div>
        </div>
      </div>

      <div class="form-item">
        <label class="form-label">备注</label>
        <input v-model="form.remark" class="form-control" placeholder="说明工费与加价依据，例如：工费按 8 月工厂报价调整" />
      </div>

      <div class="formula-note">
        <p><strong>公式说明</strong></p>
        <p>1、售价 =（实时金价 + 金价溢价 + 工费）× 克重 + 电商服务费 + IT 服务费 + 税费</p>
        <p>2、税费 =（（实时金价 + 金价溢价 + 工费）× 克重 + 电商服务费 + IT 服务费）× 税率</p>
        <p>3、销售成本 = 入库成本 × 克重 + 保费 + 运费 + 包装费 + 证书费 + 锁价软件费 + 税费 + 第三方支付费 + 账户结算费 + 电商服务费 + IT 服务费 + 自定义科目</p>
        <p>4、保本成本 =（入库成本 + 保费 + 按单固定费用）÷（1 − 税费折算率 − 支付费率 − 结算费率 − 自定义按售价费率），即刚好覆盖全部成本的售价</p>
        <p>5、毛利率 =（售价 − 销售成本）÷ 售价；毛利 = 售价 − 销售成本</p>
        <p>6、电商服务费、IT 服务费按元/件计取；勾选「按科目」时取销售成本科目的配置值，取消勾选可按本规格单独填写。</p>
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="formVisible = false">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存修改' }}</button>
    </template>
  </ProModal>

  <ProModal v-model:visible="trialVisible" title="售价试算" width="1080px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <PriceCalculator />
  </ProModal>

  <ProModal v-model:visible="bookVisible" title="溢价规则设置" width="720px" :confirm-loading="bookSaving" @confirm="saveBook">
    <div class="form-stack book-form">
      <p class="book-intro">商品售价中的金价溢价 =（实时金价与入库成本的差额）× 设定的溢价比例，按以下两种情况自动套用：</p>
      <div class="book-rule">
        <div class="book-rule-row">
          <span class="book-rule-tag book-rule-rise">实时金价 ＞ 入库成本</span>
          <span class="book-rule-formula">溢价 =（实时金价 − 入库成本）×</span>
          <UnitInput v-model="bookDraft.riseRatio" unit="%" :min="0" :step="0.5" class="book-rule-input" />
          <span class="book-rule-tip">建议区间 1% ~ 3%</span>
        </div>
        <div class="book-rule-row">
          <span class="book-rule-tag book-rule-fall">实时金价 ≤ 入库成本</span>
          <span class="book-rule-formula">溢价 =（入库成本 − 实时金价）×</span>
          <UnitInput v-model="bookDraft.fallRatio" unit="%" :min="0" :step="0.5" class="book-rule-input" />
          <span class="book-rule-tip">建议区间 5% ~ 10%</span>
        </div>
      </div>
      <div class="book-rule book-check">
        <div class="book-rule-row">
          <span class="book-rule-tag book-rule-check">价格检查</span>
          <span class="book-rule-formula">售价 − 销售成本 ＞</span>
          <UnitInput v-model="bookDraft.minProfitAmount" unit="元/件" :min="0" :step="1" class="book-rule-input" />
          <span class="book-rule-tip">默认 5 元</span>
        </div>
        <p class="book-check-note">售价与销售成本的差额不大于该金额时，系统自动将该规格的价格状态设为停用，避免金价波动导致亏损售卖；重新启用需人工操作，且启用时仍会校验该金额。</p>
      </div>
      <div class="open-note">调整比例或保底金额后，全部规格的销售价、毛利与价格检查结果立即重算，无需逐行修改。</div>
    </div>
  </ProModal>

  <!-- 统一销售价格版本记录 -->
  <ProModal v-model:visible="historyVisible" title="价格版本记录" width="960px" :show-footer="false" height="min(calc(100vh - 48px), 760px)">
    <div v-if="historyTarget" class="history-stack">
      <div class="history-head">
        <strong>{{ historyTarget.spuName }} · {{ historyTarget.grams }}克</strong>
        <span>{{ historyTarget.skuCode }} · 历史版本只读</span>
      </div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>序号</th><th>版本</th><th>工费</th><th>电商服务费</th><th>IT 服务费</th><th>税费</th><th>版本状态</th><th>操作人</th><th>生效时间</th></tr></thead>
      <tbody><tr v-for="(item, index) in historyRows" :key="item.id"><td class="text-muted">{{ index + 1 }}</td><td><span class="tag tag-info">{{ item.version }}</span></td><td>¥{{ money(item.craftFee) }}/克</td><td>{{ item.useCostEcom === false ? `¥${money(item.ecomFee)}/件` : '按科目' }}</td><td>{{ item.useCostIt === false ? `¥${money(item.itFee)}/件` : '按科目' }}</td><td>{{ item.useCostTax === false ? percentText(item.taxRate) : '按科目' }}</td><td><StatusTag :status="item.version === historyTarget.rule?.version ? '当前版本' : '历史版本'" :type="item.version === historyTarget.rule?.version ? 'success' : 'gray'" /></td><td>{{ item.operator }}</td><td>{{ formatDateTime(item.effectiveAt) }}</td></tr></tbody></table></div>
    </div>
  </ProModal>

  <!-- 状态确认弹层 -->
  <ProModal v-model:visible="statusVisible" :title="statusTone === 'disable' ? '停用销售价格' : '启用销售价格'" width="520px" :confirm-loading="statusSaving" confirm-text="确认" @confirm="confirmStatus">
    <div v-if="statusTarget" class="form-stack">
      <div class="action-brief">
        <div><span>规格</span><strong>{{ statusTarget.spuName }} · {{ statusTarget.grams }}克（{{ statusTarget.skuCode }}）</strong></div>
      </div>
      <div class="notice-box">
        <span v-if="statusTone === 'disable'">停用后不再作为所有客户的售价口径，重新启用时会按实时金价重算。</span>
        <span v-else>启用后立即按上金所实时金价重算关联该规格的统一销售价。</span>
      </div>
    </div>
  </ProModal>

  <!-- 批量调价弹层 -->
  <ProModal v-model:visible="batchVisible" title="批量调价" width="860px" :confirm-loading="batchSaving" confirm-text="确认调价" @confirm="submitBatch" height="min(calc(100vh - 48px), 760px)">
    <div class="form-stack">
      <div class="form-item">
        <label class="form-label">调整项</label>
        <div class="check-row">
          <label v-for="opt in BATCH_FIELDS" :key="opt.key" class="check-item"><input v-model="batchForm.fields" type="checkbox" :value="opt.key" />{{ opt.label }}</label>
        </div>
      </div>
      <div class="form-row">
        <div class="form-item">
          <label class="form-label">调整方式</label>
          <ProSelect v-model="batchForm.mode" class="form-control">
            <option value="rate">按比例浮动（%）</option>
            <option value="amount">按固定金额加减</option>
            <option value="set">统一设为</option>
          </ProSelect>
        </div>
        <div class="form-item">
          <label class="form-label">调整数值</label>
          <UnitInput v-model="batchForm.value" :unit="batchValueUnit" :step="0.01" />
          <p class="form-tip">{{ batchValueTip }}</p>
        </div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="required">*</span>变更说明</label>
        <input v-model="batchForm.remark" class="form-control" placeholder="例如：活动前统一调整工费" />
      </div>
      <div class="batch-summary">影响 {{ batchTargets.length }} 个规格、{{ batchPreview.length }} 项参数</div>
      <div class="table-wrap batch-table">
        <table class="data-table">
          <thead><tr><th>序号</th><th>规格</th><th>调整项</th><th>原值</th><th>新值</th><th>校验</th></tr></thead>
          <tbody>
            <tr v-for="(item, index) in batchPreview" :key="item.key">
              <td class="text-muted">{{ index + 1 }}</td>
              <td>{{ item.spec }}</td>
              <td>{{ item.label }}</td>
              <td>{{ item.oldText }}</td>
              <td>{{ item.newText }}</td>
              <td><span v-if="item.error" class="text-red">{{ item.error }}</span><span v-else class="tag tag-info">可调整</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!batchPreview.length" class="empty-tip">请选择至少一个调整项。</p>
    </div>
  </ProModal>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import ListPage from '../../../framework/page-templates/ListPage.vue'
import ProModal from '../../../framework/components/ProModal.vue'
import ProSelect from '../../../framework/components/ProSelect.vue'
import StatusTag from '../../../framework/components/StatusTag.vue'
import InlineNumber from '../../../framework/components/InlineNumber.vue'
import UnitInput from '../../../framework/components/UnitInput.vue'
import { formatDateTime } from '../../../framework/utils/datetime.js'
import InfoTip from '../../../framework/components/InfoTip.vue'
import { formatMoney as money } from '../../../framework/utils/money.js'
import { showToast } from '../../../framework/utils/toast.js'
import { mock, paginateTreeRows } from '../mock.js'
import { liveGold, startLiveGold } from '../liveGold.js'
import {
  inboundCostOf, invalidateCostCache, loadCostContext, quotePrice, resolveCostParams,
} from '../costModel.js'
import { categorySelectOptions, orderCategoryTree } from '../categoryTree.js'
import PriceCalculator from './PriceCalculator.vue'
import { exportExcel } from '../../../framework/utils/export.js'

/* ---------- 基础状态 ---------- */
const trialVisible = ref(false)
const listRef = ref(null)
const allRules = ref([])       // salePremiumRules 全部记录
const spus = ref([])
const products = ref([])       // SKU 列表
const categories = ref([])
const costContext = ref(null)
const book = reactive({ name: '人民币标准价格本', currency: 'CNY', region: '中国大陆', riseRatio: 0.02, fallRatio: 0.08 })

/* 展示价统一按上金所实时金价计算 */
const livePrice = computed(() => Number(liveGold.price || 0))

/* ---------- 筛选项 & 列表列 ---------- */
const MARGIN_FILTERS = [
  { label: '存在亏损', value: 'loss' },
  { label: '毛利率低于 8%', value: 'low' },
  { label: '毛利正常', value: 'ok' },
]
const fields = computed(() => [
  { key: 'kwName', label: '款式 / SKU 编码', placeholder: '请输入款式名或 SKU 编码' },
  { key: 'category', label: '商品分类', type: 'select', options: categories.value.map((item) => ({ label: item.name, value: item.code, depth: item.depth })) },
  { key: 'status', label: '配置状态', type: 'select', options: [{ label: '已配置', value: 'configured' }, { label: '未配置', value: 'missing' }] },
  { key: 'priceStatus', label: '价格状态', type: 'select', options: [{ label: '启用', value: '启用' }, { label: '停用', value: '停用' }] },
  { key: 'margin', label: '毛利情况', type: 'select', options: MARGIN_FILTERS },
])
const columns = [
  { key: 'info', label: '款式规格', minWidth: 230, tip: '按款式分组展示：款式行显示款式图片、名称、规格数与 SPU 编号，规格行显示克重与 SKU 编号' },
  { key: 'current', label: '售价', width: 170, align: 'right', tip: '当前参数下的单件售价，随实时金价实时重算' },
  { key: 'cost', label: '销售成本', width: 170, align: 'right', tip: '入库成本 + 销售成本科目的全成本（含保费、运费、服务费、税费等）' },
  { key: 'breakeven', label: '保本成本', width: 170, align: 'right', tip: '售价降到该值时，代收款刚好覆盖全部成本' },
  { key: 'craft', label: '工费', width: 180 },
  { key: 'margin', label: '毛利率', width: 140, align: 'right' },
  { key: 'config', label: '配置状态', width: 100, tip: '该规格是否已维护统一销售价：未配置的规格需先补充价格参数后再启用' },
  { key: 'check', label: '价格检查', width: 150, tip: '系统实时校验：售价 − 销售成本 必须大于保底金额（默认 ¥5），不满足时自动将该规格价格状态设为停用' },
  { key: 'status', label: '价格状态', width: 120 },
  { key: 'actions', label: '操作', width: 140, align: 'right' },
]

/* ---------- 工具函数 ---------- */
function percentText(value) {
  if (value === null || value === undefined || value === '') return '—'
  return `${Number((Number(value || 0) * 100).toFixed(2))}%`
}
function marginText(value) {
  if (value === null || value === undefined) return '—'
  return `${(Number(value) * 100).toFixed(2)}%`
}
function marginClass(value) {
  if (value === null || value === undefined) return ''
  if (Number(value) < 0) return 'is-loss'
  return Number(value) < 0.08 ? 'is-thin' : 'is-healthy'
}

/** 按分类+克重匹配价格记录（per-SKU 的合并记录） */
function findRule(category, grams) {
  return allRules.value.find((rule) => rule.category === category && Number(rule.grams) === Number(grams))
}

/** 统一销售价报价测算 */
function quoteOf(row) {
  if (!costContext.value) return null
  return quotePrice(costContext.value, { category: row.category }, Number(row.grams), livePrice.value)
}

/** 弹层实时报价：将编辑中的统一价格参数写入临时规则，避免沿用旧报价 */
function previewRuleQuote(category, grams, params) {
  if (!costContext.value || !category || !(Number(grams) > 0)) return null
  const now = new Date().toISOString()
  const tempRule = {
    id: 'preview',
    code: 'preview',
    category,
    grams: Number(grams),
    craftFee: Number(params.craftFee || 0),
    ecomFee: Number(params.ecomFee || 0),
    itFee: Number(params.itFee || 0),
    taxRate: Number(params.taxRate || 0) / 100,
    useCostEcom: !!params.useCostEcom,
    useCostIt: !!params.useCostIt,
    useCostTax: !!params.useCostTax,
    minPriceUnit: params.minPriceUnit === '' ? null : Number(params.minPriceUnit || 0),
    status: params.status || '启用',
    version: params.version || 'preview',
    effectiveAt: now,
    remark: '',
    createdAt: now,
    updatedAt: now,
    operator: 'preview',
  }
  const tempContext = { ...costContext.value, rules: [tempRule] }
  return quotePrice(tempContext, { category }, Number(grams), livePrice.value)
}

/* ---------- SPU/SKU 树形构建 ---------- */
function buildSpuTree(skuList, spuList) {
  const grouped = new Map()
  skuList.forEach((sku) => {
    const key = String(sku.spuId || '')
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(sku)
  })
  const result = []
  const pushGroup = (key, spu) => {
    const items = grouped.get(key) || []
    const sorted = [...items].sort((a, b) => Number(a.grams) - Number(b.grams))
    const lead = sorted[0] || null
    result.push({
      id: `spu:${key}`,
      group: true,
      level: 1,
      name: spu?.name || lead?.name || '未归集',
      spuId: spu?.code || key || '未归集',
      image: spu?.image || lead?.image || '',
      skuCount: items.length,
      category: spu?.category || lead?.category || '',
      subCategory: spu?.subCategory || lead?.subCategory || '',
    })
    sorted.forEach((sku) => {
      const rule = findRule(sku.category, sku.grams)
      const hasRule = !!rule
      const hasQuote = hasRule && !!costContext.value
      const quote = hasQuote ? quoteOf({ category: sku.category, grams: sku.grams }) : null
      const check = hasQuote ? priceCheckOf(quote) : null
      result.push({
        ...sku,
        level: 2,
        group: false,
        rule,
        hasRule,
        hasQuote,
        quote,
        check,
        spuName: spu?.name || lead?.name || '',
        categoryName: categoryLabelOf(sku.category),
      })
    })
    grouped.delete(key)
  }
  spuList.forEach((spu) => pushGroup(String(spu.id), spu))
  grouped.forEach((items, key) => pushGroup(key, null))
  return result
}

function categoryLabelOf(code) {
  const find = (list, c) => list.find((x) => x.code === c || x.code === c)
  if (find(categories.value, code)) return find(categories.value, code).name
  return code || '—'
}

/* ---------- request ---------- */
async function request(params) {
  const { page = 1, pageSize = 10, kwName = '', category = '', status = '', priceStatus = '', margin = '' } = params
  const [skuResult, spuResult, categoryResult, context] = await Promise.all([
    mock.query('products', { page: 1, pageSize: 10000 }),
    mock.query('spus', { page: 1, pageSize: 10000 }),
    mock.query('productCategories', { page: 1, pageSize: 10000 }),
    loadCostContext(),
  ])
  allRules.value = context.rules || []
  costContext.value = context
  Object.assign(book, context.priceBookRow || {}, context.priceBook || {})
  await autoDisableFailedRules()

  categories.value = orderCategoryTree(categoryResult.list).map((item) => ({ ...item, level: item.depth + 1 }))
  spus.value = spuResult.list
  products.value = skuResult.list

  const lower = (v) => String(v ?? '').toLowerCase()
  let skuList = products.value.filter((sku) => {
    const lowerKw = lower(kwName)
    if (lowerKw) {
      const spu = spuResult.list.find((s) => s.id === sku.spuId)
      const matchKw = lower(spu?.name || sku.name).includes(lowerKw) || lower(sku.skuCode).includes(lowerKw)
      if (!matchKw) return false
    }
    if (category) {
      if (sku.category !== category && sku.subCategory !== category) return false
    }
    const rule = findRule(sku.category, sku.grams)
    if (status === 'configured' && !rule) return false
    if (status === 'missing' && rule) return false
    if (priceStatus && (!rule || rule.status !== priceStatus)) return false
    // 毛利筛选：按统一销售价毛利率判断
    if (margin) {
      const quote = quotePrice(costContext.value, { category: sku.category }, Number(sku.grams), livePrice.value)
      if (!marginMatches(quote?.sale?.margin, margin)) return false
    }
    return true
  })

  const treeRows = buildSpuTree(skuList, spuResult.list)
  return paginateTreeRows(treeRows, page, pageSize)
}

function marginMatches(value, filter) {
  if (value === null || value === undefined) return false
  if (filter === 'loss') return value < 0
  if (filter === 'low') return value >= 0 && value < 0.08
  return value >= 0.08
}

async function loadData() {
  const [categoryResult, context] = await Promise.all([
    mock.query('productCategories', { page: 1, pageSize: 100 }),
    loadCostContext(),
  ])
  categories.value = categorySelectOptions(categoryResult.list)
  costContext.value = context
  Object.assign(book, context.priceBookRow || {}, context.priceBook || {})
}

/* ---------- 价格本参数 ---------- */
const bookVisible = ref(false)
const bookSaving = ref(false)
const bookDraft = reactive({ riseRatio: 2, fallRatio: 8, minProfitAmount: 5 })

function openBook() {
  bookDraft.riseRatio = Number((Number(book.riseRatio || 0) * 100).toFixed(2))
  bookDraft.fallRatio = Number((Number(book.fallRatio || 0) * 100).toFixed(2))
  bookDraft.minProfitAmount = Number(book.minProfitAmount ?? 5)
  bookVisible.value = true
}
async function saveBook() {
  if (!(bookDraft.riseRatio >= 0) || !(bookDraft.fallRatio >= 0)) { showToast('溢价比例不能小于 0'); return }
  if (!(Number(bookDraft.minProfitAmount) >= 0)) { showToast('售价保底金额不能小于 0'); return }
  bookSaving.value = true
  try {
    const now = new Date().toISOString()
    await mock.update('priceBooks', book.id || 'PB-CNY-01', {
      riseRatio: Number(bookDraft.riseRatio) / 100,
      fallRatio: Number(bookDraft.fallRatio) / 100,
      minProfitAmount: Number(bookDraft.minProfitAmount),
      updatedAt: now,
      operator: '系统管理员',
    })
    invalidateCostCache()
    book.riseRatio = Number(bookDraft.riseRatio) / 100
    book.fallRatio = Number(bookDraft.fallRatio) / 100
    book.minProfitAmount = Number(bookDraft.minProfitAmount)
    bookVisible.value = false
    await listRef.value?.refresh()
    showToast('溢价规则已保存，全部规格已按新规则重算')
  } finally {
    bookSaving.value = false
  }
}

/* ---------- 价格检查：售价 − 销售成本 必须大于保底金额 ---------- */
function minProfitAmount() {
  const value = Number(book.minProfitAmount)
  return Number.isFinite(value) && value >= 0 ? value : 5
}
function priceCheckOf(quote) {
  if (!quote?.sale) return null
  const threshold = minProfitAmount()
  const profit = Number(quote.sale.profit || 0)
  return { threshold, profit, pass: profit > threshold }
}
function failsPriceCheck(row) {
  if (!row?.rule || !costContext.value) return false
  const quote = quotePrice(costContext.value, { category: row.category }, Number(row.grams), livePrice.value)
  const check = priceCheckOf(quote)
  return !!check && !check.pass
}
let autoCheckPending = null
/** 价格检查不达标的启用中规格，系统自动停用并记录版本 */
async function autoDisableFailedRules() {
  if (!costContext.value || !allRules.value.length) return
  if (autoCheckPending) return autoCheckPending
  autoCheckPending = (async () => {
    const now = new Date().toISOString()
    let changed = false
    for (const rule of allRules.value) {
      if (rule.status !== '启用') continue
      const quote = quotePrice(costContext.value, { category: rule.category }, Number(rule.grams), livePrice.value)
      const check = priceCheckOf(quote)
      if (!check || check.pass) continue
      const oldRule = { ...rule }
      await archiveRuleVersion(oldRule, now, '价格检查不达标自动停用')
      const updatedRule = {
        ...oldRule,
        status: '停用',
        version: nextVersion(oldRule.version),
        effectiveAt: now,
        updatedAt: now,
        operator: '系统',
      }
      await mock.update('salePremiumRules', oldRule.id, updatedRule)
      Object.assign(rule, updatedRule)
      changed = true
    }
    if (changed) invalidateCostCache()
  })().finally(() => { autoCheckPending = null })
  return autoCheckPending
}

/* ---------- 版本号 ---------- */
function nextVersion(version) {
  const match = String(version || 'V1.0').match(/V(\d+)\.(\d+)/)
  return match ? `V${match[1]}.${Number(match[2]) + 1}` : 'V1.1'
}

/** 统一价格参数变更后，同步商品售价并留下调价记录 */
async function recalculateLinked(skuRow, updatedRule, now) {
  // 找到所有相同 category + grams 的 SKU（即共用同一价格记录的 SKU）
  const targets = products.value.filter((p) => p.category === skuRow.category && Number(p.grams) === Number(skuRow.grams))
  if (!costContext.value) return 0
  const tempContext = {
    ...costContext.value,
    rules: [...(costContext.value.rules || []).filter((rule) => rule.id !== updatedRule.id), updatedRule],
  }
  const quote = quotePrice(tempContext, { category: skuRow.category }, Number(skuRow.grams), livePrice.value)
  const nextPrice = quote?.sale?.saleTotal ?? null
  if (nextPrice === null) return 0
  let done = 0
  for (const product of targets) {
    if (Number(product.price) === Number(nextPrice)) continue
    await mock.update('products', product.id, { price: nextPrice, updatedAt: now })
    await mock.create('priceRecords', {
      id: `PRC${Date.now()}${product.grams}`, productId: product.id, productName: product.name, grams: product.grams,
      pricingMethod: '价格本', oldPrice: product.price, newPrice: nextPrice,
      reason: `${updatedRule.version} 生效`, operator: '系统管理员', createdAt: now,
    })
    done++
  }
  return done
}

/** 归档统一销售价格旧版本 */
async function archiveRuleVersion(rule, now, changeReason = '销售价格修改后归档') {
  await mock.create('salePremiumRuleVersions', {
    ruleId: rule.id,
    id: `${rule.id}-${rule.version}-${Date.now()}`,
    craftFee: rule.craftFee,
    ecomFee: rule.ecomFee,
    itFee: rule.itFee,
    taxRate: rule.taxRate,
    useCostEcom: rule.useCostEcom,
    useCostIt: rule.useCostIt,
    useCostTax: rule.useCostTax,
    minPriceUnit: rule.minPriceUnit,
    status: rule.status,
    version: rule.version,
    effectiveAt: rule.effectiveAt,
    operator: rule.operator || '系统管理员',
    changeReason,
    createdAt: now,
  })
}

/* ---------- 行内编辑工费 ---------- */
async function saveCraft(row, value) {
  if (!(Number(value) >= 0)) { showToast('工费不能小于 0'); return }
  if (!row.rule) return
  const oldRule = row.rule
  const now = new Date().toISOString()
  const next = nextVersion(oldRule.version)
  await archiveRuleVersion(oldRule, now)
  const updatedRule = { ...oldRule, craftFee: Number(value), version: next, effectiveAt: now, updatedAt: now }
  await mock.update('salePremiumRules', oldRule.id, updatedRule)
  invalidateCostCache()
  // 刷新本地缓存
  const idx = allRules.value.findIndex((r) => r.id === oldRule.id)
  if (idx >= 0) allRules.value[idx] = updatedRule
  let count = 0
  if (oldRule.status === '启用') {
    count = await recalculateLinked(row, updatedRule, now)
  }
  await listRef.value?.refresh()
  showToast(`已保存 ${next}` + (count ? `，重算 ${count} 个商品售价` : ''))
}

/* ---------- 编辑弹层 ---------- */
const formVisible = ref(false)
const saving = ref(false)
const form = ref(null)

/** 弹层实时测算预览 */
const previewQuote = computed(() => {
  const f = form.value
  if (!f) return null
  return previewRuleQuote(f.category, f.grams, f)
})

/** 当前分类在销售成本科目中的实际取值：勾选「按销售成本科目」时回填并置灰 */
const formCostParams = computed(() => {
  const f = form.value
  if (!f || !costContext.value) return { ecomFee: 0, itFee: 0, taxRate: 0 }
  const params = resolveCostParams(costContext.value.base, costContext.value.overrides, f.category)
  return {
    ecomFee: Number(params.ecomFee || 0),
    itFee: Number(params.itFee || 0),
    taxRate: Number(((params.vatRate || 0) * 100).toFixed(2)),
  }
})

function applyCostSource(key) {
  const f = form.value
  if (!f) return
  const flags = { ecomFee: 'useCostEcom', itFee: 'useCostIt', taxRate: 'useCostTax' }
  if (f[flags[key]]) f[key] = formCostParams.value[key]
}

async function openEdit(row) {
  if (!row.rule) { showToast('该规格尚未配置价格，请先在溢价规则设置中检查'); return }
  const inbound = inboundCostOf(costContext.value, row.category)
  const params = resolveCostParams(costContext.value?.base, costContext.value?.overrides, row.category)
  const costEcomFee = Number(params.ecomFee || 0)
  const costItFee = Number(params.itFee || 0)
  const costTaxRate = Number(((params.vatRate || 0) * 100).toFixed(2))
  form.value = {
    ruleId: row.rule.id,
    spuId: row.spuId,
    spuName: row.spuName || row.name,
    skuCode: row.skuCode,
    category: row.category,
    grams: row.grams,
    categoryName: row.categoryName,
    inboundUnit: inbound?.unitCost ?? livePrice.value,
    remark: row.rule.remark || '',
    categoryCostParams: {},
    craftFee: Number(row.rule.craftFee ?? 0),
    ecomFee: row.rule.useCostEcom === false ? Number(row.rule.ecomFee ?? 0) : costEcomFee,
    itFee: row.rule.useCostIt === false ? Number(row.rule.itFee ?? 0) : costItFee,
    taxRate: row.rule.useCostTax === false ? Number(((row.rule.taxRate ?? 0) * 100).toFixed(2)) : costTaxRate,
    useCostEcom: row.rule.useCostEcom !== false,
    useCostIt: row.rule.useCostIt !== false,
    useCostTax: row.rule.useCostTax !== false,
    minPriceUnit: row.rule.minPriceUnit ?? '',
    version: row.rule.version,
  }
  formVisible.value = true
}

async function save() {
  const f = form.value
  if (!f) return
  if (!(f.craftFee >= 0)) { showToast('工费不能小于 0'); return }
  if ((!(f.ecomFee >= 0) || !(f.itFee >= 0) || !(f.taxRate >= 0))) { showToast('服务费与税费不能小于 0'); return }

  saving.value = true
  try {
    const now = new Date().toISOString()
    const oldRule = await mock.get('salePremiumRules', f.ruleId)
    await archiveRuleVersion(oldRule, now)
    const payload = {
      ...oldRule,
      craftFee: Number(f.craftFee || 0),
      ecomFee: Number(f.ecomFee || 0),
      itFee: Number(f.itFee || 0),
      taxRate: Number(f.taxRate || 0) / 100,
      useCostEcom: !!f.useCostEcom,
      useCostIt: !!f.useCostIt,
      useCostTax: !!f.useCostTax,
      version: nextVersion(oldRule.version),
      effectiveAt: now,
      remark: f.remark.trim(),
      updatedAt: now,
    }
    await mock.update('salePremiumRules', f.ruleId, payload)
    invalidateCostCache()
    let count = 0
    if (payload.status === '启用') {
      count = await recalculateLinked({ category: f.category, grams: f.grams }, payload, now)
    }
    formVisible.value = false
    await listRef.value?.refresh()
    showToast(`价格已保存，${payload.version}` + (count ? `，已重算 ${count} 个商品售价` : ''))
  } finally {
    saving.value = false
  }
}

/* ---------- 版本记录 ---------- */
const historyVisible = ref(false)
const historyTarget = ref(null)
const historyRows = ref([])

async function openHistory(row) {
  if (!row.rule) return
  historyTarget.value = row
  const result = await mock.query('salePremiumRuleVersions', {
    ruleId: row.rule.id,
    page: 1,
    pageSize: 100,
    sorter: { field: 'createdAt', order: 'desc' },
  })
  historyRows.value = result.list
    .filter((item, idx, arr) => arr.findIndex((candidate) => candidate.version === item.version) === idx)
  historyVisible.value = true
}

/* ---------- 价格状态开关 ---------- */
const statusVisible = ref(false)
const statusTarget = ref(null)
const statusTone = ref('enable')
const statusSaving = ref(false)

function requestStatus(row) {
  if (!row.rule) return
  if (row.rule.status !== '启用' && failsPriceCheck(row)) {
    const quote = quotePrice(costContext.value, { category: row.category }, Number(row.grams), livePrice.value)
    const check = priceCheckOf(quote)
    showToast(`售价 − 销售成本 为 ¥${money(check.profit)}，未大于保底金额 ¥${money(check.threshold)}，无法启用`)
    return
  }
  statusTarget.value = row
  statusTone.value = row.rule.status === '启用' ? 'disable' : 'enable'
  statusVisible.value = true
}

async function confirmStatus() {
  if (!statusTarget.value || !statusTarget.value.rule) return
  statusSaving.value = true
  try {
    const row = statusTarget.value
    const nextStatus = statusTone.value === 'enable' ? '启用' : '停用'
    if (nextStatus === '启用' && failsPriceCheck(row)) {
      const quote = quotePrice(costContext.value, { category: row.category }, Number(row.grams), livePrice.value)
      const check = priceCheckOf(quote)
      statusVisible.value = false
      await listRef.value?.refresh()
      showToast(`售价 − 销售成本 为 ¥${money(check.profit)}，未大于保底金额 ¥${money(check.threshold)}，无法启用`)
      return
    }
    const now = new Date().toISOString()
    const oldRule = row.rule
    await archiveRuleVersion(oldRule, now)
    const updatedRule = {
      ...oldRule,
      status: nextStatus,
      version: nextVersion(oldRule.version),
      effectiveAt: now,
      updatedAt: now,
    }
    await mock.update('salePremiumRules', oldRule.id, updatedRule)
    invalidateCostCache()
    let count = 0
    if (nextStatus === '启用') {
      count = await recalculateLinked(row, updatedRule, now)
    }
    statusVisible.value = false
    await listRef.value?.refresh()
    showToast(`销售价格已${nextStatus}` + (count ? `，重算 ${count} 个商品售价` : ''))
  } finally {
    statusSaving.value = false
    statusTarget.value = null
  }
}

/* ---------- 批量调价 ---------- */
const batchVisible = ref(false)
const batchSaving = ref(false)
const batchTargets = ref([])
const batchClear = ref(null)
const BATCH_FIELDS = [
  { key: 'craftFee', label: '工费' },
  { key: 'ecomFee', label: '电商服务费' },
  { key: 'itFee', label: 'IT 服务费' },
  { key: 'taxRate', label: '税费比例' },
]
const batchForm = reactive({ fields: ['craftFee'], mode: 'rate', value: 0, remark: '' })
const batchValueTip = computed(() => batchForm.mode === 'rate'
  ? '正数上浮、负数下调，以当前值为基数'
  : batchForm.mode === 'amount'
    ? '正数加、负数减'
    : '以输入值统一覆盖所选调整项')
const batchValueUnit = computed(() => (batchForm.mode === 'rate' ? '%' : '元'))

function fieldMeta(rule, key) {
  if (key === 'craftFee') return { label: '工费', value: Number(rule.craftFee || 0), unit: '元/克' }
  if (key === 'ecomFee') return { label: '电商服务费', value: Number(rule.ecomFee || 0), unit: '元/件' }
  if (key === 'itFee') return { label: 'IT 服务费', value: Number(rule.itFee || 0), unit: '元/件' }
  return { label: '税费比例', value: Number(((rule.taxRate || 0) * 100).toFixed(2)), unit: '%' }
}
function round2(value) { return Math.round((Number(value) + Number.EPSILON) * 100) / 100 }
function nextBatchValue(old) {
  if (batchForm.mode === 'set') return round2(batchForm.value)
  if (batchForm.mode === 'rate') return round2(old * (1 + Number(batchForm.value) / 100))
  return round2(old + Number(batchForm.value))
}

const batchPreview = computed(() => {
  const items = []
  if (!batchForm.fields.length) return items
  for (const row of batchTargets.value) {
    if (!row.rule) continue
    for (const key of batchForm.fields) {
      const meta = fieldMeta(row.rule, key)
      if (!meta) continue
      const next = nextBatchValue(meta.value)
      let error = ''
      if (!Number.isFinite(next)) error = '数值无效'
      else if (next < 0) error = '不能小于 0'
      else if (key === 'taxRate' && next > 100) error = '比例超过 100%'
      items.push({
        key: `${row.rule.id}:${key}`,
        spec: `${row.spuName || ''} · ${row.grams}克`,
        label: meta.label,
        oldText: `${meta.value} ${meta.unit}`,
        newText: error ? '—' : `${next} ${meta.unit}`,
        error,
      })
    }
  }
  return items
})
const batchInvalidCount = computed(() => batchPreview.value.filter((item) => item.error).length)

function openBatch(rows, clear) {
  if (!rows.length) return
  batchTargets.value = rows.filter((r) => r.hasRule)
  batchClear.value = clear
  Object.assign(batchForm, { fields: ['craftFee'], mode: 'rate', value: 0, remark: '批量调价' })
  batchVisible.value = true
}

async function submitBatch() {
  if (!batchForm.fields.length) { showToast('请选择至少一个调整项'); return }
  if (!batchForm.remark.trim()) { showToast('请填写变更说明'); return }
  if (batchInvalidCount.value) { showToast('存在不可调整的参数，请调整方式或调整项'); return }
  batchSaving.value = true
  const now = new Date().toISOString()
  const parameterCount = batchPreview.value.length
  let done = 0
  try {
    for (const row of batchTargets.value) {
      if (!row.rule) continue
      const oldRule = row.rule
      const patch = {}
      for (const key of batchForm.fields) {
        const meta = fieldMeta(oldRule, key)
        if (!meta) continue
        const next = nextBatchValue(meta.value)
        if (key === 'craftFee') patch.craftFee = next
        else if (key === 'ecomFee') { patch.ecomFee = next; patch.useCostEcom = false }
        else if (key === 'itFee') { patch.itFee = next; patch.useCostIt = false }
        else { patch.taxRate = next / 100; patch.useCostTax = false }
      }
      await archiveRuleVersion(oldRule, now)
      const updatedRule = {
        ...oldRule,
        ...patch,
        version: nextVersion(oldRule.version),
        effectiveAt: now,
        updatedAt: now,
      }
      await mock.update('salePremiumRules', oldRule.id, updatedRule)
      invalidateCostCache()
      if (oldRule.status === '启用') await recalculateLinked(row, updatedRule, now)
      done++
    }
    batchVisible.value = false
    batchClear.value?.()
    batchClear.value = null
    batchTargets.value = []
    await listRef.value?.refresh()
    showToast(`已完成 ${done} 个规格、${parameterCount} 项参数的批量调价`)
  } catch (error) {
    showToast(error.message || '批量调价失败，请重试')
  } finally {
    batchSaving.value = false
  }
}

/* ---------- 批量启用 / 停用（沿用选择的 SKU 行） ---------- */
function batchEnable(rows, clear) {
  applyBatchStatus(rows, '启用', clear)
}
function requestBatchStatus(rows, next, clear) {
  applyBatchStatus(rows, next, clear)
}

async function applyBatchStatus(rows, next, clear) {
  const selected = rows.filter((r) => r.hasRule)
  if (!selected.length) return
  const targets = next === '启用' ? selected.filter((row) => !failsPriceCheck(row)) : selected
  const blocked = selected.length - targets.length
  if (!targets.length) {
    showToast(`所选规格价格检查均不达标（售价 − 销售成本需大于 ¥${money(minProfitAmount())}），无法启用`)
    return
  }
  const now = new Date().toISOString()
  let skuCount = 0
  try {
    for (const row of targets) {
      if (!row.rule || row.rule.status === next) continue
      const oldRule = row.rule
      await archiveRuleVersion(oldRule, now)
      const updatedRule = {
        ...oldRule,
        status: next,
        version: nextVersion(oldRule.version),
        effectiveAt: now,
        updatedAt: now,
      }
      await mock.update('salePremiumRules', oldRule.id, updatedRule)
      invalidateCostCache()
      if (next === '启用') skuCount += await recalculateLinked(row, updatedRule, now)
    }
    await listRef.value?.refresh()
    clear?.()
    showToast(`已${next} ${targets.length} 个规格` + (skuCount ? `，重算 ${skuCount} 个商品售价` : '') + (blocked ? `，${blocked} 个价格检查不达标未启用` : ''))
  } catch (e) {
    showToast(e.message || '操作失败')
  }
}

onMounted(() => {
  startLiveGold()
  loadData()
})
</script>

<style scoped>
.rule-group { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.rule-group strong { font-weight: 600; }
.rule-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.rule-title-line { display: flex; align-items: center; gap: var(--space-sm); min-width: 0; }
.rule-title-line strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tree-branch { flex: none; width: 12px; height: 1px; margin-right: 6px; background: var(--border-color); }
.product-thumb { width: 48px; height: 48px; flex: 0 0 auto; object-fit: cover; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-muted); }
.product-thumb-sm { width: 36px; height: 36px; border-radius: var(--radius-sm); }
.rule-info { display: flex; align-items: center; gap: 6px; }
.code-text { font-family: var(--font-mono); font-size: var(--fs-12); color: var(--text-secondary); }

.price-lines { display: flex; flex-direction: column; gap: 2px; color: var(--text-secondary); font-size: var(--fs-12); }
.price-lines strong { font-weight: 600; color: var(--text-main); font-size: var(--fs-14); }
.price-lines strong small { margin-left: 2px; color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.price-lines em { font-style: normal; color: var(--text-muted); }
.price-lines em.is-loss { color: var(--color-danger); }
.price-lines em.is-thin { color: var(--color-warning); }
.price-lines em.is-healthy { color: var(--color-success); }

.text-muted { color: var(--text-muted); font-size: var(--fs-12); }
.is-loss { color: var(--color-danger); font-weight: 600; }
.is-thin { color: var(--color-warning); font-weight: 600; }
.is-healthy { color: var(--color-success); font-weight: 600; }

.toolbar-tip { color: var(--text-muted); font-size: var(--fs-12); }

.status-switch {
  display: inline-flex; align-items: center; gap: 6px; padding: 2px 6px 2px 2px;
  border: none; border-radius: var(--radius-full); background: transparent; color: var(--text-muted); font-size: var(--fs-12); cursor: pointer;
}
.status-knob { position: relative; width: 28px; height: 16px; border-radius: var(--radius-full); background: var(--bg-muted); box-shadow: inset 0 0 0 1px var(--border-color); transition: background 0.15s; }
.status-knob::after {
  content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2); transition: transform 0.15s;
}
.status-switch.is-on .status-knob { background: var(--color-primary); }
.status-switch.is-on .status-knob::after { transform: translateX(12px); }
.status-switch.is-on .status-text { color: var(--color-primary); }

.book-form { gap: 20px; }
.book-intro { margin: 0; color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.7; }
.book-rule { padding: 2px 24px; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); }
.book-rule-row { display: grid; grid-template-columns: 160px minmax(0, 1fr) 92px 116px; align-items: center; gap: 12px; padding: 18px 0; }
.book-rule-row + .book-rule-row { border-top: 1px dashed var(--border-light); }
.book-rule-tag { padding: 5px 12px; border-radius: var(--radius-full); font-size: var(--fs-12); font-weight: 500; text-align: center; white-space: nowrap; }
.book-rule-rise { background: rgba(245, 108, 108, 0.1); color: var(--color-danger); }
.book-rule-fall { background: rgba(64, 158, 255, 0.1); color: var(--color-info); }
.book-rule-formula { color: var(--text-secondary); font-size: var(--fs-14); white-space: nowrap; }
.book-rule-row .book-rule-input { width: 100%; }
.book-rule-tip { color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; }
.book-check .book-rule-row { grid-template-columns: 160px minmax(0, 1fr) 116px 100px; }
.book-rule-check { background: var(--bg-muted); color: var(--text-secondary); }
.book-check-note { margin: 0 0 16px; color: var(--text-muted); font-size: var(--fs-12); line-height: 1.6; }
.check-cell { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.check-detail { color: var(--color-danger); font-size: var(--fs-12); white-space: nowrap; }
.open-note { padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--color-primary-soft); color: var(--text-secondary); font-size: var(--fs-13); }
.notice-box { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--color-info-soft); color: var(--text-secondary); font-size: var(--fs-13); line-height: 1.6; }
.action-brief { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); }
.action-brief div { display: flex; flex-direction: column; gap: 2px; }
.action-brief span { color: var(--text-muted); font-size: var(--fs-12); }
.action-brief strong { font-size: var(--fs-13); }

.check-row { display: flex; flex-wrap: wrap; gap: var(--space-sm) var(--space-lg); }
.check-item { display: inline-flex; align-items: center; gap: 6px; color: var(--text-secondary); font-size: var(--fs-13); cursor: pointer; }
.check-item input { accent-color: var(--color-primary); }

.batch-summary { color: var(--text-secondary); font-size: var(--fs-13); }
.batch-table { max-height: 260px; overflow: auto; }
.batch-table table { width: 100%; }
.empty-tip { color: var(--text-muted); font-size: var(--fs-13); }

/* 弹层内 SKU 摘要 */
.sku-brief { display: flex; flex-wrap: wrap; gap: var(--space-lg); align-items: center; padding: var(--space-md) var(--space-lg); border-radius: var(--radius-md); background: var(--bg-muted); margin-bottom: var(--space-lg); }
.sku-brief span { margin-right: 2px; }
.sku-brief code { font-family: var(--font-mono); background: var(--color-primary-soft); padding: 1px 6px; border-radius: 4px; font-size: var(--fs-12); }

/* 编辑 SKU 价格弹层 */
/* 售价构成：表格式布局，表头 / 数值 / 勾选三行对齐 */
.formula-table { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); border: 1px solid var(--border-light); border-radius: var(--radius-md); overflow: hidden; }
.formula-table > * { min-width: 0; border-right: 1px solid var(--border-light); }
.formula-table > *:nth-child(8n) { border-right: none; }
.ft-label { padding: 7px 12px; background: var(--bg-muted); color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; border-bottom: 1px solid var(--border-light); overflow: hidden; text-overflow: ellipsis; }
.ft-cell { display: flex; align-items: center; padding: 8px 12px; border-bottom: 1px solid var(--border-light); }
.ft-cell :deep(.unit-input) { width: 100%; }
.ft-value { font-size: var(--fs-13); font-weight: 600; color: var(--text-main); white-space: nowrap; }
.ft-value small { margin-left: 2px; color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.ft-blank { display: block; }
.ft-toggle { display: flex; align-items: center; gap: 4px; padding: 6px 12px; color: var(--text-muted); font-size: var(--fs-12); white-space: nowrap; cursor: pointer; }
.ft-toggle input { accent-color: var(--color-primary); }
.ft-label-result, .ft-cell-result { background: var(--color-primary-soft); }
.ft-cell-result .ft-value { color: var(--color-primary); }
.formula-note { display: flex; flex-direction: column; gap: 4px; padding: 10px 14px; border-radius: var(--radius-md); background: var(--bg-muted); }
.formula-note p { margin: 0; color: var(--text-secondary); font-size: var(--fs-12); line-height: 1.6; }
.formula-note strong { margin-right: 8px; color: var(--text-main); font-weight: 600; }
.sale-form-block { padding: 20px 22px; border: 1px solid var(--border-light); border-radius: var(--radius-md); background: var(--bg-card); }
.form-section-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; font-size: var(--fs-14); font-weight: 600; color: var(--text-main); margin-bottom: 16px; }
.section-hint { color: var(--text-muted); font-size: var(--fs-12); font-weight: 400; }
.preview-strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-md); padding: 14px 18px; border-radius: var(--radius-md); background: var(--bg-muted); margin-top: 16px; }
.preview-strip > div { display: flex; flex-direction: column; gap: 2px; }
.preview-strip span { color: var(--text-muted); font-size: var(--fs-12); }
.preview-strip strong { font-size: var(--fs-14); font-weight: 600; }
.preview-strip small { color: var(--text-muted); font-size: var(--fs-12); }

.history-stack { display: flex; flex-direction: column; gap: var(--space-lg); }
.history-head { display: flex; flex-direction: column; gap: var(--space-xs); }
.history-head span { color: var(--text-muted); font-size: var(--fs-12); }

.field-row { display: flex; align-items: center; gap: 6px; }
.field-row > :first-child { flex: 1; min-width: 0; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-md); }
.form-label-line { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); margin-bottom: 6px; }
.cost-toggle { display: inline-flex; align-items: center; gap: 4px; color: var(--text-muted); font-size: var(--fs-12); cursor: pointer; white-space: nowrap; }
.cost-toggle input { accent-color: var(--color-primary); }

@media (max-width: 900px) {
  .form-grid, .form-row { grid-template-columns: 1fr; }
}
</style>
