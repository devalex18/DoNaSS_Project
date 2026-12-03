import { client } from '../../conf/axios';
import type { CreateCustomerPayload, Customer } from '../types/Customer';

export async function listCustomers(q?: string): Promise<Customer[]> {
  const params = q?.trim() ? { q: q.trim() } : {};
  const response = await client.get<Customer[]>('/customers', { params });
  return response.data;
}

export async function getCustomerById(id: number): Promise<Customer> {
  const response = await client.get<Customer>(`/customers/${id}`);
  return response.data;
}

export async function createCustomer(payload: CreateCustomerPayload): Promise<Customer> {
  const response = await client.post<Customer>('/customers', payload);
  return response.data;
}
