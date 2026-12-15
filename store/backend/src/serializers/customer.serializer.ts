import { Customer } from '@prisma/client';
import { PublicShippingAddressDto } from './sale.serializer';

export interface PublicCustomerDto {
  id: number;
  name: string;
  phone: string;
  socialMediaProfile: string | null;
  shippingAddress: PublicShippingAddressDto | null;
}

export function serializeCustomer(customer: Customer): PublicCustomerDto {
  const shippingAddress: PublicShippingAddressDto | null =
    customer.shippingFullName &&
    customer.shippingStreet &&
    customer.shippingNumber &&
    customer.shippingNeighborhood &&
    customer.shippingCity &&
    customer.shippingState &&
    customer.shippingZipCode &&
    customer.shippingPhone
      ? {
          fullName: customer.shippingFullName,
          street: customer.shippingStreet,
          number: customer.shippingNumber,
          neighborhood: customer.shippingNeighborhood,
          city: customer.shippingCity,
          state: customer.shippingState,
          zipCode: customer.shippingZipCode,
          phone: customer.shippingPhone,
        }
      : null;

  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    socialMediaProfile: customer.socialMediaProfile ?? null,
    shippingAddress,
  };
}