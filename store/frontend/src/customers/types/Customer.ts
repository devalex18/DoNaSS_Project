export interface Customer {
  id: number;
  name: string;
  phone: string;
  socialMediaProfile: string | null;
}

export interface CreateCustomerPayload {
  name: string;
  phone: string;
  socialMediaProfile?: string | null;
}
