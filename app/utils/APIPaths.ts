/* eslint-disable @typescript-eslint/no-explicit-any -- request params mirror free-form DRF query strings */
import $axios from "./axiosInstance";

/**
 * Every call the CEO portal makes to the Django API. Requests go to this
 * app's BFF (/api/proxy/...), which adds the signed-in user's token.
 * Sign-in / sign-out / password reset live in app/lib/authApi.ts.
 */
const apiService = {
  // Dashboard (the live snapshot itself is fetched in app/lib/live.ts)
  fetchDashboardTrends: () =>
    Promise.all([
      $axios.get("/dashboard/revenue-trends/"),
      $axios.get("/dashboard/daily-bookings/"),
      $axios.get("/dashboard/car-distribution/"),
      $axios.get("/dashboard/top-cars/"),
    ]).then(([trends, daily, distribution, top]) => ({
      trends: trends.data.trends,
      dailyBookings: daily.data.daily_data,
      carDistribution: distribution.data.distribution,
      topCars: top.data.top_cars,
    })),

  // Fleet
  fetchCars: (params?: { page?: number }) => $axios.get("/cars/", { params }),
  fetchCarById: (id: string) => $axios.get(`/cars/${id}/`),
  createCar: (data: FormData) => $axios.post("/cars/", data),
  /** Partial update: only the fields that changed are sent. */
  patchCar: (id: string, data: FormData) => $axios.patch(`/cars/${id}/`, data),
  deleteCar: (id: string) => $axios.delete(`/cars/${id}/`),

  // Customers
  fetchCustomers: (params?: any) => $axios.get("/customers/", { params }),
  fetchCustomerById: (id: string) => $axios.get(`/customers/${id}/bookings/`),
  sendBulkMessage: (data: { customerIds: string[]; message: string }) =>
    $axios.post("/customers/send-bulk-sms/", { customer_ids: data.customerIds, message: data.message }),

  // Bookings
  fetchDashboardMetrics: (params?: any) => $axios.get("/bookings/metrics/", { params }),
  fetchBookingTrends: (params?: any) => $axios.get("/bookings/trends/", { params }),
  fetchBookings: (params?: any) => $axios.get("/bookings/recent/", { params }),
  fetchBookingById: (id: string) => $axios.get(`/bookings/${id}/`),

  // Reports
  fetchComprehensiveFinancialReport: (params: any) => $axios.get("/reports/financial/", { params }),
  fetchFinancialProjections: (params: any) => $axios.get("/reports/financial/projections/", { params }),
  fetchLedger: (params?: { start?: string; end?: string; category?: string }) => $axios.get("/reports/ledger/", { params }),
  createLedgerEntry: (data: { date: string; category: string; amount: string; description?: string; reference?: string; car?: string | null }) =>
    $axios.post("/reports/ledger/", data),
  deleteLedgerEntry: (id: string) => $axios.delete(`/reports/ledger/${id}/`),

  // Fleet control (CEO)
  retireCar: (id: string, data: { disposal_date: string; disposal_amount: string; reason: string }) => $axios.post(`/cars/${id}/retire/`, data),
  fetchFleetAlerts: () => $axios.get("/cars/alerts/"),
  fetchIncidents: (openOnly = true) => $axios.get("/events/incidents/", { params: openOnly ? { open: 1 } : {} }),

  // Staff
  fetchStaff: (params?: any) => $axios.get("/staff/", { params }),
  fetchStaffById: (id: string) => $axios.get(`/staff/${id}/`),
  createStaff: (data: any) => $axios.post("/staff/", data),
  updateStaff: (id: string, data: any) => $axios.put(`/staff/${id}/`, data),
  deleteStaff: (id: string) => $axios.delete(`/staff/${id}/`),
  suspendStaff: (id: string) => $axios.post(`/staff/${id}/suspend/`),
  terminateStaff: (id: string, data: any) => $axios.post(`/staff/${id}/terminate/`, data),
  reactivateStaff: (id: string) => $axios.post(`/staff/${id}/reactivate/`),
  fetchStaffBookings: (id: string, params?: any) => $axios.get(`/staff/${id}/bookings/`, { params }),
  fetchStaffSalaryHistory: (id: string, params?: any) => $axios.get(`/staff/${id}/salary_history/`, { params }),
  fetchStaffDashboardMetrics: () => $axios.get("/staff/dashboard_metrics/"),
  fetchDriverPerformance: () => $axios.get("/staff/driver_performance/"),
};

export default apiService;
