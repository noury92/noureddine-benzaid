import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface User {
  id: number;
  username: string;
  role: 'admin' | 'reception' | 'room';
  full_name: string;
  room_id?: number;
}

export interface Room {
  id: number;
  name: string;
}

export interface InventoryItem {
  id: number;
  room_id: number;
  item_name: string;
  status: 'intact' | 'broken' | 'missing';
}

export interface Check {
  id: number;
  room_id: number;
  receptionist_id: number;
  timestamp: string;
  notes: string;
  room_name: string;
  receptionist_name: string;
}

export interface Report {
  id: number;
  room_id: number;
  user_id: number;
  message: string;
  timestamp: string;
  status: string;
  room_name: string;
  user_name: string;
}

export interface Stay {
  id: number;
  room_id: number;
  user_id: number;
  guest_name: string;
  guest_profession: string;
  guest_company: string;
  entry_date: string;
  exit_date: string;
  room_name: string;
  user_name: string;
}
