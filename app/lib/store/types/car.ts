// types/car.ts
export interface TimelineEvent {
  id: string;
  date: string;
  type: "revenue" | "maintenance" | "insurance" | "accident" | "inspection" | "other";
  title: string;
  description: string;
  amount?: number;
}

export interface MaintenanceRecord {
  id: string;
  date: string;
  type: string;
  cost: number;
  description: string;
  garage: string;
}

export interface InsurancePolicy {
  id: string;
  provider: string;
  policyNumber: string;
  startDate: string;
  endDate: string;
  insurance_amount: number;
  status: "active" | "expired" | "pending";
}

export interface CarBooking {
  id: string;
  customerId: string;
  customerName: string;
  startDate: string;
  endDate: string;
  totalAmount: number;
  status: "active" | "completed" | "cancelled";
}

export interface Car {
  id: string;
  make: string;
  model: string;
  year: number;
  color: string;
  car_type?: string;
  registrationDate: string;
  // dailyRate?: number;
  depreciationRate?: number;
  currentValue?: number;
  status: "available" | "rented" | "reserved" | "extended_booking" | "maintenance" | "retired";
  imageUrl: string;
  // rating: number;
  total_revenue: number;
  total_expenses: number;
  purchasePrice?: number;
  timelineEvents: TimelineEvent[];
  maintenanceRecords: MaintenanceRecord[];
  insurancePolicies: InsurancePolicy[];
  bookings: CarBooking[];
  
  // Additional fields for backend integration
  color_hex?: string;
  status_display?: string;
  fuel_type_display?: string;
  transmission_display?: string;
  net_profit?: number | string;
  purchase_price?: number | string;
  purchase_date?: string;
  created_at?: string;
  license_plate?: string;
  vin?: string;
  weekly_rate?: number;
  monthly_rate?: number;
  fuel_type?: "petrol" | "diesel" | "electric" | "hybrid";
  transmission?: "automatic" | "manual";
  seats?: number;
  mileage?: number;
  features?: string[];
  images?: string[];
  description?: string;
  insurance_expiry?: string;
  last_service_date?: string;
  next_service_date?: string | null;
  roadworthy_expiry?: string | null;
  service_interval_km?: number;
  next_service_km?: number | null;
  disposal_date?: string | null;
}

export interface CarFormData {
  make: string;
  model: string;
  year: number;
  color: string;
  color_hex?: string;
  license_plate: string;
  vin?: string;
  purchase_price: number;
  purchase_date: string;
  car_type: string;
  fuel_type: "petrol" | "diesel" | "electric" | "hybrid";
  transmission: "automatic" | "manual";
  seats: number;
  mileage: number;
  features: string[];
  description?: string;
  insurance_company?: string;
  policy_number?: string;
  policy_type?: string;
  insurance_amount?: number;
  insurance_start_date?: string;
  insurance_end_date?: string;
  /** Roadworthy (DVLA) certificate expiry. */
  roadworthy_expiry?: string;
  /** Kilometres between services (default 5,000). */
  service_interval_km?: number;
  images?: File[];
}

export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
}