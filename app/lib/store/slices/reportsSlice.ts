import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { RootState } from "../store";
import apiService from "@/app/utils/APIPaths";
import { apiErrorMessage } from "@/app/lib/errors";

/* Shapes returned by GET /reports/financial/ (see YOS_back/reports/finance.py). */

export type RowKind = "header" | "item" | "subtotal" | "total" | "grand" | "memo";

/** One line of a financial statement. `previous` is the comparative period (or the opening balance). */
export interface StatementRow {
  key: string;
  label: string;
  kind: RowKind;
  indent: number;
  amount: number | null;
  previous: number | null;
  note: string | null;
}

export interface Kpi {
  key: string;
  label: string;
  value: number | null;
  previous: number | null;
  unit: "GHS" | "%" | "days" | "count";
  hint: string | null;
  change: number | null;
}

export interface Ratio {
  key: string;
  label: string;
  value: number | null;
  unit: "%" | "x" | "GHS";
  note: string;
}

export interface VehicleRow {
  vehicle_id: string;
  make: string;
  model: string;
  year: number;
  license_plate: string;
  status: string;
  revenue: number;
  maintenance: number;
  insurance: number;
  depreciation: number;
  contribution: number;
  margin: number | null;
  rental_days: number;
  available_days: number;
  utilisation: number;
  bookings: number;
  adr: number | null;
  book_value: number;
}

export interface FinancialReport {
  report_id: string;
  generated_at: string;
  period: { start: string; end: string; type: string; label: string; days: number; is_partial: boolean };
  previous_period: { start: string; end: string; label: string };
  basis: {
    accounting: string;
    rental_tax_rate: number;
    corporate_tax_rate: number;
    useful_life_years: number;
    residual_rate: number;
    unaudited: boolean;
  };
  kpis: Kpi[];
  income_statement: StatementRow[];
  balance_sheet: { rows: StatementRow[]; balanced: boolean; difference: number; as_at: string };
  cash_flow: StatementRow[];
  ratios: { group: string; items: Ratio[] }[];
  vehicles: VehicleRow[];
  customers: {
    active: number;
    new: number;
    returning: number;
    retention_rate: number | null;
    active_change: number | null;
    top_customer_share: number | null;
    top: { id: string; name: string; revenue: number; share: number | null }[];
  };
  receivables: {
    buckets: { key: string; label: string; amount: number; count: number }[];
    largest: { booking_id: string; reference: string; customer: string; amount: number; days_overdue: number }[];
  };
  trend: { period: string; start: string; revenue: number; net_profit: number; cash_collected: number; utilisation: number }[];
  analysis: { commentary: string[]; risks: { level: "High" | "Medium" | "Low"; risk: string; detail: string }[] };
  data_checks: string[];
}

export interface FinancialProjection {
  base: { from: string; to: string; revenue: number; net_profit: number; ebitda: number; net_margin: number | null; actual_growth: number | null };
  assumptions: { revenue_growth_rate: number; margins: string; note: string };
  scenarios: { scenario: string; growth_rate: number; years: { year: number; revenue: number; ebitda: number; net_profit: number }[] }[];
}

export interface FetchReportParams {
  type: "quarterly" | "annual" | "monthly";
  year: string;
  quarter?: number;
  month?: number;
}

interface ReportsState {
  report: FinancialReport | null;
  projections: FinancialProjection | null;
  loading: boolean;
  error: string | null;
}

const initialState: ReportsState = { report: null, projections: null, loading: false, error: null };

export const fetchFinancialReport = createAsyncThunk<FinancialReport, FetchReportParams, { rejectValue: string }>(
  "reports/fetchFinancialReport",
  async (params, { rejectWithValue }) => {
    try {
      return (await apiService.fetchComprehensiveFinancialReport(params)).data as FinancialReport;
    } catch (error) {
      return rejectWithValue(apiErrorMessage(error));
    }
  }
);

/** Secondary fetch: failures here don't blank the main report. */
export const fetchFinancialProjections = createAsyncThunk<FinancialProjection, { years: number; growth_rate: number }, { rejectValue: string }>(
  "reports/fetchFinancialProjections",
  async (params, { rejectWithValue }) => {
    try {
      return (await apiService.fetchFinancialProjections(params)).data as FinancialProjection;
    } catch (error) {
      return rejectWithValue(apiErrorMessage(error));
    }
  }
);

export const reportsSlice = createSlice({
  name: "reports",
  initialState,
  reducers: {
    clearReport: (state) => {
      state.report = null;
      state.projections = null;
      state.error = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFinancialReport.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFinancialReport.fulfilled, (state, action) => {
        state.loading = false;
        state.report = action.payload;
      })
      .addCase(fetchFinancialReport.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Could not load the report.";
      })
      .addCase(fetchFinancialProjections.fulfilled, (state, action) => {
        state.projections = action.payload;
      })
      .addCase(fetchFinancialProjections.rejected, (state) => {
        state.projections = null;
      });
  },
});

export const { clearReport, clearError } = reportsSlice.actions;

export const selectFinancialReport = (state: RootState) => state.reports.report;
export const selectFinancialProjections = (state: RootState) => state.reports.projections;
export const selectReportsLoading = (state: RootState) => state.reports.loading;
export const selectReportsError = (state: RootState) => state.reports.error;

export default reportsSlice.reducer;
