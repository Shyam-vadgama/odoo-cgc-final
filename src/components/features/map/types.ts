import { LatLngExpression } from 'leaflet';

export interface Mechanic {
  _id: string;
  name: string;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
    address?: string;
  };
  profile: {
    specialties?: string[];
    rating?: number;
    yearsExperience?: number;
  };
  shopName?: string;
}

export interface LocationUpdate {
  userId: string;
  name: string;
  latitude: number;
  longitude: number;
  timestamp: number;
  role?: 'user' | 'mechanic' | 'admin';
}

export interface CustomMarkerProps {
  position: LatLngExpression;
  icon: any;
  children?: React.ReactNode;
}
