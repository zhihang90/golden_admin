<template>
  <div class="theme-switcher">
    <ProSelect
      v-if="showMode"
      class="mode-select"
      :model-value="state.mode"
      title="外观模式"
      @update:model-value="setMode"
    >
      <option v-for="mode in modeOptions" :key="mode.key" :value="mode.key">{{ mode.label }}</option>
    </ProSelect>
    <div v-if="showBrand" class="brand-dots" title="品牌色">
      <button
        v-for="option in brandOptions"
        :key="option.key"
        type="button"
        class="brand-dot"
        :class="{ active: state.brand === option.key }"
        :style="{ background: option.color }"
        :title="option.label"
        :aria-label="`品牌色：${option.label}`"
        @click="setBrand(option.key)"
      ></button>
    </div>
  </div>
</template>

<script setup>
/**
 * 主题切换器：外观模式（浅色 / 深色 / 跟随系统）+ 品牌色。
 * 放在 AppShell 的 #actions 插槽即可使用；状态持久化在 localStorage。
 * showMode / showBrand 可按需只渲染其中一部分（用户菜单里拆成两行）。
 */
import { useTheme } from '../theme/index.js'

defineProps({
  showMode: { type: Boolean, default: true },
  showBrand: { type: Boolean, default: true },
})

const { state, modeOptions, brandOptions, setMode, setBrand } = useTheme()
</script>

<style scoped>
.theme-switcher {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}
.mode-select {
  height: 28px;
  padding: 0 6px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-card);
  color: var(--text-main);
  font-size: var(--fs-12);
  outline: none;
  cursor: pointer;
}
.brand-dots {
  display: flex;
  align-items: center;
  gap: 6px;
}
.brand-dot {
  width: 14px;
  height: 14px;
  padding: 0;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
}
.brand-dot:hover {
  transform: scale(1.15);
}
.brand-dot.active {
  box-shadow: 0 0 0 2px var(--bg-card), 0 0 0 4px var(--color-primary);
}
</style>
