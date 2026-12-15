export interface CustomerShippingAddress {
  fullName: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  socialMediaProfile: string | null;
  shippingAddress?: CustomerShippingAddress | null;
}

export interface CreateCustomerPayload {
  name: string;
  phone: string;
  socialMediaProfile?: string | null;
}