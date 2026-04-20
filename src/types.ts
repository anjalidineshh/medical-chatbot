export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  college?: string;
  monthlyBudget: number;
  currency: string;
  theme?: 'light' | 'dark' | 'system';
  createdAt: string;
}

export interface Expense {
  id?: string;
  userId: string;
  amount: number;
  category: string;
  type: 'expense' | 'income';
  date: string;
  paymentMethod: string;
  notes: string;
  isRecurring?: boolean;
  createdAt: string;
}

export type Category = 'Food' | 'Transport' | 'Study Materials' | 'Shopping' | 'Entertainment' | 'Other';
