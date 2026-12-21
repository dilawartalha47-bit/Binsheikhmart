import type { Dispatch, SetStateAction } from 'react';

export type CategoryId = 'grocery' | 'electronics' | 'kitchen' | 'beauty' | 'vegetables';

export type Item = {
  id: string;
  name: string;
  category: CategoryId;
  unit: string;
  price: number;
  emoji: string;
  photo?: string;
};

export type Settings = {
  shopName: string;
  tagline: string;
  since: string;
  whatsapp: string;
  jazzcash: string;
  easypaisa: string;
  accountName: string;
  domain: string;
  address: string;
  hours: string;
  logo: string | null;
  pin: string;
  onboarded: boolean;
};

export type Customer = {
  name: string;
  address: string;
  phone: string;
};

export type Cart = Record<string, number>;

export type Setter<T> = Dispatch<SetStateAction<T>>;
