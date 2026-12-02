import { Zap, Wrench, Hammer, Snowflake, Paintbrush, Stethoscope, GraduationCap, Smartphone } from 'lucide-react';

/**
 * Quick tiles on the Home page. Each opens a City Directory search; `search` matches the directory category name.
 */
export const SERVICE_CATEGORIES = [
  { name: 'Electrician', icon: Zap, search: 'Electrician' },
  { name: 'Plumber', icon: Wrench, search: 'Plumber' },
  { name: 'Carpenter', icon: Hammer, search: 'Carpenter' },
  { name: 'AC Repair', icon: Snowflake, search: 'AC & Refrigerator' },
  { name: 'Painter', icon: Paintbrush, search: 'Painters' },
  { name: 'Doctors', icon: Stethoscope, search: 'Doctor' },
  { name: 'Schools', icon: GraduationCap, search: 'School' },
  { name: 'Mobile Repair', icon: Smartphone, search: 'Mobile' },
];
