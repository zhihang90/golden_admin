/**
 * 侧边栏菜单项图标注册表。
 * key 为 nav.js 菜单项的 icon 字段（小写短横线），value 为 Lucide 组件。
 * 查不到时 AppShell 会 fallback 为 label 首字。
 */
import {
  // 已有
  Users,
  Building2,
  UserCog,
  Menu as MenuIcon,
  Home,
  LayoutDashboard,
  // 商品中心
  Package,
  Tags,
  Box,
  FileText,
  Percent,
  Calculator,
  Factory,
  LayoutGrid,
  Warehouse,
  // 交易中心
  ShoppingCart,
  PackageCheck,
  Receipt,
  // 物流中心
  Truck,
  ScanLine,
  Store,
  // 会员中心
  BadgeCheck,
  AlertTriangle,
  Trophy,
  // 营销中心
  Megaphone,
  TrendingUp,
  // 财务中心
  Wallet,
  Banknote,
  // 行情中心
  Bell,
  // 风控中心
  ShieldCheck,
  ScrollText,
  Lock,
  Settings,
  SlidersHorizontal,
  Activity,
  // 系统管理 - 平台配置
  Database,
  MessageSquare,
} from 'lucide-vue-next'

export const menuIcons = {
  // 已有
  home: Home,
  'layout-dashboard': LayoutDashboard,
  users: Users,
  building: Building2,
  'user-cog': UserCog,
  menu: MenuIcon,
  // 商品中心
  package: Package,
  tags: Tags,
  box: Box,
  'file-text': FileText,
  percent: Percent,
  calculator: Calculator,
  factory: Factory,
  'layout-grid': LayoutGrid,
  warehouse: Warehouse,
  // 交易中心
  'shopping-cart': ShoppingCart,
  'package-check': PackageCheck,
  receipt: Receipt,
  // 物流中心
  truck: Truck,
  'scan-line': ScanLine,
  store: Store,
  // 会员中心
  'badge-check': BadgeCheck,
  'alert-triangle': AlertTriangle,
  trophy: Trophy,
  // 营销中心
  megaphone: Megaphone,
  'trending-up': TrendingUp,
  // 财务中心
  wallet: Wallet,
  banknote: Banknote,
  // 行情中心
  bell: Bell,
  // 风控中心
  'shield-check': ShieldCheck,
  'scroll-text': ScrollText,
  lock: Lock,
  settings: Settings,
  sliders: SlidersHorizontal,
  activity: Activity,
  // 系统管理 - 平台配置
  database: Database,
  'message-square': MessageSquare,
}
