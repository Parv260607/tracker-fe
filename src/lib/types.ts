/** Mirrors the backend API. All money fields are integer paise unless stated. */

export interface Settings {
  defaultBrandId: string | null;
  defaultCigarettesPerBox: number;
  dailyTarget: number | null;
  goalNotifications: boolean;
  stockWarnings: boolean;
  allowUntrackedConsumption: boolean;
  theme: 'dark' | 'light';
}
export interface User {
  id: string;
  name: string;
  email: string;
  timezone: string;
  currency: string;
  settings: Settings;
}

export interface Brand {
  _id: string;
  brandName: string;
  productName: string;
  cigarettesPerBox: number;
  defaultBoxPrice: number;
  isActive: boolean;
}

export type PurchaseType = 'INDIVIDUAL' | 'BOX' | 'MULTI_BOX';
export interface Purchase {
  _id: string;
  brandId: string;
  brandNameSnapshot: string;
  productNameSnapshot: string;
  kind: 'PURCHASE' | 'ADJUSTMENT';
  purchaseType: PurchaseType;
  boxesPurchased: number;
  cigarettesPerBox: number;
  totalCigarettes: number;
  pricePerBox: number;
  pricePerCigarette: number;
  totalAmount: number;
  costPerCigarette: number; // paise, may be fractional
  remainingQuantity: number;
  purchaseDate: string;
  vendor: string;
  notes: string;
}
export interface PurchaseTotals {
  purchaseType: PurchaseType;
  boxesPurchased: number;
  cigarettesPerBox: number;
  totalCigarettes: number;
  pricePerBox: number;
  pricePerCigarette: number;
  totalAmount: number;
  costPerCigarette: number;
}

export type Occasion =
  | 'AFTER_WAKING_UP' | 'AFTER_BREAKFAST' | 'AFTER_LUNCH' | 'AFTER_DINNER' | 'DURING_WORK'
  | 'WITH_TEA_COFFEE' | 'DURING_STRESS' | 'SOCIAL' | 'OTHER';
export interface BatchAllocation {
  purchaseId: string | null;
  quantity: number;
  unitCost: number;
  totalCost: number;
}
export interface SmokingLog {
  _id: string;
  brandId: string;
  brandNameSnapshot: string;
  quantity: number;
  smokingDateTime: string;
  occasion: Occasion | null;
  mood: string;
  location: string;
  notes: string;
  allowUntracked: boolean;
  justBought?: boolean;
  /** logged together with a family member */
  together?: boolean;
  /** cigarettes taken from your stock and handed to the partner (not counted as smoked by you) */
  sharedQuantity?: number;
  togetherWithName?: string;
  untrackedQuantity: number;
  totalCost: number;
  batchAllocations: BatchAllocation[];
}
export interface Alert {
  type: 'GOAL' | 'LOW_STOCK' | 'UNTRACKED';
  level: 'info' | 'warning';
  message: string;
}
export interface CreateSmokingResult {
  log: SmokingLog;
  alerts: Alert[];
  partnerName?: string;
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface InventorySummary {
  totalPurchased: number;
  totalSmoked: number;
  trackedConsumed: number;
  untrackedConsumed: number;
  available: number;
  totalPurchaseValue: number;
  remainingValue: number;
}
export interface InventoryBrandRow {
  brandId: string;
  brandName: string;
  productName: string;
  isActive: boolean;
  totalPurchased: number;
  totalSmoked: number;
  untrackedConsumed: number;
  available: number;
  purchaseValue: number;
  remainingValue: number;
  consumptionCost: number;
}
export interface InventoryBatch {
  purchaseId: string;
  brandId: string;
  brandName: string;
  productName: string;
  kind: 'PURCHASE' | 'ADJUSTMENT';
  purchaseDate: string;
  totalCigarettes: number;
  consumed: number;
  remaining: number;
  costPerCigarette: number;
  totalAmount: number;
  remainingValue: number;
}

export interface DashboardOverview {
  consumption: {
    today: number; yesterday: number; week: number; month: number; total: number; averagePerDay: number; trackedDays: number;
    highestDay: { date: string; count: number } | null; stock: number;
  };
  financial: {
    totalSpent: number; spentThisMonth: number; spentThisWeek: number; averageDailyExpense: number;
    averageCostPerCigarette: number; estimatedMonthlySpend: number; consumptionCost: number;
  };
  stock: InventorySummary;
}
export interface DailyPoint { date: string; count: number; cost: number }
export interface ConsumptionSeries { from: string; to: string; total: number; series: DailyPoint[] }
export interface MonthlyExpensePoint { month: string; amount: number; cigarettes: number; purchases: number; changePercent: number | null }
export interface TimeDistribution {
  from: string; to: string;
  hourly: { hour: number; label: string; count: number }[];
  periods: { key: string; label: string; count: number }[];
  averageGapMinutes: number | null;
}
export interface Trends {
  from: string; to: string;
  series: { date: string; count: number; movingAverage: number }[];
  slopePerDay: number; trendPercent: number; recentPeriodDays: number; recentTotal: number; previousTotal: number;
  changePercent: number | null;
  direction: 'INCREASING' | 'DECREASING' | 'STABLE';
  weekdays: { weekday: string; short: string; total: number; days: number; average: number }[];
}

export interface DailyAnalytics {
  from: string; to: string;
  days: {
    date: string; count: number; cost: number; sessions: number; firstAt: string | null; lastAt: string | null;
    firstTime: string | null; lastTime: string | null; averageGapMinutes: number | null;
  }[];
  summary: { total: number; totalCost: number; maxInOneDay: { date: string; count: number } | null; averageGapMinutes: number | null; averagePerDay: number };
}
export interface HourlyAnalytics {
  from: string; to: string;
  hourly: { hour: number; label: string; count: number }[];
  periods: { key: string; label: string; range: string; count: number; percent: number }[];
  mostActive: { key: string; label: string; count: number } | null;
  averageGapMinutes: number | null;
  peakHour: number | null;
}
export interface WeeklyAnalytics {
  weeks: {
    weekStart: string; weekEnd: string; isCurrent: boolean; total: number; averagePerDay: number; consumptionCost: number;
    purchaseSpend: number; mostActiveWeekday: string | null; changePercent: number | null; perWeekday: number[];
  }[];
  mostActiveWeekday: string | null;
  weekdayTotals: { weekday: string; total: number }[];
}
export interface MonthlyAnalytics {
  months: {
    month: string; total: number; averagePerDay: number; consumptionCost: number; purchaseSpend: number;
    changePercent: number | null; changeAbsolute: number | null;
  }[];
}
export interface CalendarData {
  month: string; firstWeekday: number; max: number; totalCount: number; totalCost: number;
  days: { date: string; count: number; cost: number; sessions: number; level: 0 | 1 | 2 | 3 | 4 }[];
}
export interface Records {
  hasData: boolean;
  longestGap?: { minutes: number; from: string; to: string } | null;
  lowestDay?: { date: string; count: number } | null;
  highestDay?: { date: string; count: number } | null;
  lowestWeek?: { weekStart: string; count: number } | null;
  bestReductionStreak?: { length: number; from: string; to: string; threshold: number; basis: string };
}

export interface ExpenseSummary {
  actual: { lifetime: number; thisMonth: number; thisWeek: number; perDay: number; perMonth: number; purchaseCount: number };
  consumption: { lifetime: number; thisMonth: number; thisWeek: number; perDay: number; perMonth: number };
  averageCostPerCigarette: number;
  remainingInventoryValue: number;
  remainingStock: number;
  trackedDays: number;
}
export interface ExpenseMonthly {
  months: { month: string; actualSpend: number; purchasedCigarettes: number; consumptionCost: number; smoked: number; actualChangePercent: number | null }[];
}
export interface Projections {
  isEstimate: true;
  basis: { averageCigarettesPerDay: number; costPerCigarette: number; windowDays: number; note: string };
  projections: { key: string; label: string; days: number; cigarettes: number; estimatedCost: number }[];
}

export type GoalType = 'DAILY_LIMIT' | 'WEEKLY_LIMIT' | 'MONTHLY_SPEND_LIMIT' | 'REDUCTION_PERCENT';
export interface GoalProgress {
  goalType: GoalType;
  target: number;
  current: number;
  percent: number;
  status: 'ON_TRACK' | 'NEAR_LIMIT' | 'LIMIT_REACHED' | 'EXCEEDED';
  message: string;
  unit: 'cigarettes' | 'paise' | 'per day';
  extra?: Record<string, number>;
}
export interface Goal {
  _id: string;
  goalType: GoalType;
  targetValue: number;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  progress: GoalProgress | null;
}

export interface FamilyMember {
  id: string;
  name: string;
  email: string;
  timezone: string;
  currency: string;
  isOwner: boolean;
}
export interface FamilyInfo {
  id: string;
  name: string;
  ownerId: string;
  isOwner: boolean;
  /** only the owner receives the invite code */
  inviteCode: string | null;
  members: FamilyMember[];
}
