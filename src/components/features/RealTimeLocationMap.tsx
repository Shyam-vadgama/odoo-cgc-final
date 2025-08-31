'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import { Icon, divIcon } from 'leaflet';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSocket } from '@/components/providers/SocketProvider';
import { useLocation } from '@/hooks/useLocation';
import { useSession } from 'next-auth/react';
import { calculateDistance, formatDistance } from '@/lib/location-utils';
import { 
  MapPin, 
  Navigation, 
  Phone, 
  Star, 
  Users, 
  Clock, 
  Wrench,
  Loader2,
  CheckCircle,
  AlertCircle,
  User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import 'leaflet/dist/leaflet.css';

// Fix for default markers in Next.js
delete (Icon.Default.prototype as any)._getIconUrl;
Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface MechanicData {
  _id: string;
  name: string;
  shopName?: string;
  email: string;
  phone?: string;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
    isOnline?: boolean;
    lastUpdated?: Date;
  };
  profile: {
    rating?: number;
    completedJobs?: number;
    specialties?: string[];
    responseTime?: number;
    reliability?: number;
  };
  distance?: number;
}

interface LocationUpdate {
  userId: string;
  name: string;
  latitude: number;
  longitude: number;
  timestamp: number;
  role?: string;
}

// Custom icons with animations
const createAnimatedIcon = (
  label: string, 
  color: string, 
  isOnline: boolean = true,
  isSelected: boolean = false
) => {
  const size = isSelected ? 35 : 30;
  const borderColor = isSelected ? '#fbbf24' : 'white';
  const borderWidth = isSelected ? 4 : 3;
  
  return divIcon({
    html: `
      <div style="
        background-color: ${isOnline ? color : '#6b7280'};
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        border: ${borderWidth}px solid ${borderColor};
        box-shadow: ${isSelected ? '0 0 20px rgba(251, 191, 36, 0.6)' : '0 2px 8px rgba(0,0,0,0.3)'};
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 14px;
        font-weight: bold;
        transition: all 0.3s ease;
        animation: ${isSelected ? 'pulse 2s infinite' : 'none'};
      ">
        ${label}
      </div>
      <style>
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.1); }
          100% { transform: scale(1); }
        }
      </style>
    `,
    className: 'custom-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
};

// Component to fit bounds automatically
function MapBoundsHandler({ 
  userLocation, 
  mechanics
}: { 
  userLocation: { latitude: number; longitude: number } | null; 
  mechanics: MechanicData[]
}) {
  const map = useMap();

  useEffect(() => {
    if (userLocation && mechanics.length > 0) {
      const bounds = [
        [userLocation.latitude, userLocation.longitude],
        ...mechanics.map(mechanic => [mechanic.location.latitude, mechanic.location.longitude])
      ];
      map.fitBounds(bounds as any, { padding: [50, 50] });
    } else if (userLocation) {
      map.setView([userLocation.latitude, userLocation.longitude], 13);
    }
  }, [map, userLocation, mechanics]);

  return null;
}

interface RealTimeLocationMapProps {
  onMechanicSelect?: (mechanic: MechanicData) => void;
  selectedMechanicId?: string;
  radius?: number;
  showRadius?: boolean;
  className?: string;
  height?: string;
}

export default function RealTimeLocationMap({
  onMechanicSelect,
  selectedMechanicId,
  radius = 5,
  showRadius = true,
  className = '',
  height = '600px'
}: RealTimeLocationMapProps) {
  const { data: session } = useSession();
  const { socket, isConnected, updateLocation, subscribeToLocationUpdates, unsubscribeFromLocationUpdates } = useSocket();
  const { location, getCurrentLocation, isWatching, startWatching } = useLocation();
  
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [mechanics, setMechanics] = useState<MechanicData[]>([]);
  const [realTimeMechanics, setRealTimeMechanics] = useState<Map<string, LocationUpdate>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLocationTracking, setIsLocationTracking] = useState(false);

  // Default center (New York City)
  const defaultCenter = { latitude: 40.7128, longitude: -74.0060 };
  const mapCenter = userLocation || defaultCenter;

  // Fetch user's current location
  const requestCurrentLocation = useCallback(async () => {
    try {
      setLoading(true);
      const position = await getCurrentLocation();
      if (position) {
        setUserLocation(position);
        // Update location in real-time if connected to socket
        if (isConnected && socket) {
          updateLocation(position.latitude, position.longitude);
        }
      }
    } catch (err) {
      setError('Unable to get your current location. Please check your browser permissions.');
      console.error('Error getting location:', err);
    } finally {
      setLoading(false);
    }
  }, [getCurrentLocation, isConnected, socket, updateLocation]);

  // Fetch mechanics from database
  const fetchMechanics = useCallback(async () => {
    if (!userLocation) return;

    try {
      const response = await fetch('/api/mechanics/nearby', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          radius
        })
      });

      if (response.ok) {
        const data = await response.json();
        const mechanicsWithDistance = data.mechanics.map((mechanic: any) => ({
          ...mechanic,
          distance: calculateDistance(
            userLocation,
            { latitude: mechanic.location.latitude, longitude: mechanic.location.longitude }
          )
        }));
        setMechanics(mechanicsWithDistance);
      } else {
        throw new Error('Failed to fetch mechanics');
      }
    } catch (err) {
      setError('Failed to load nearby mechanics');
      console.error('Error fetching mechanics:', err);
    }
  }, [userLocation, radius]);

  // Handle real-time location updates from WebSocket
  const handleLocationUpdate = useCallback((update: LocationUpdate) => {
    if (update.role === 'mechanic' || update.role === 'admin') {
      setRealTimeMechanics(prev => {
        const newMap = new Map(prev);
        newMap.set(update.userId, update);
        return newMap;
      });
    }
  }, []);

  // Select mechanic and update database
  const handleMechanicSelect = async (mechanic: MechanicData) => {
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedMechanicId: mechanic._id
        })
      });

      if (response.ok) {
        if (onMechanicSelect) {
          onMechanicSelect(mechanic);
        }
      } else {
        throw new Error('Failed to select mechanic');
      }
    } catch (err) {
      console.error('Error selecting mechanic:', err);
      setError('Failed to select mechanic');
    }
  };

  // Start real-time location tracking
  const startLocationTracking = useCallback(() => {
    if (isConnected && userLocation) {
      setIsLocationTracking(true);
      startWatching();
      subscribeToLocationUpdates(handleLocationUpdate);
    }
  }, [isConnected, userLocation, startWatching, subscribeToLocationUpdates, handleLocationUpdate]);

  // Stop real-time location tracking
  const stopLocationTracking = useCallback(() => {
    setIsLocationTracking(false);
    unsubscribeFromLocationUpdates(handleLocationUpdate);
  }, [unsubscribeFromLocationUpdates, handleLocationUpdate]);

  // Initialize location on component mount
  useEffect(() => {
    requestCurrentLocation();
  }, [requestCurrentLocation]);

  // Fetch mechanics when user location changes
  useEffect(() => {
    if (userLocation) {
      fetchMechanics();
    }
  }, [userLocation, fetchMechanics]);

  // Auto-start location tracking when connected
  useEffect(() => {
    if (isConnected && userLocation && !isLocationTracking) {
      startLocationTracking();
    }

    return () => {
      if (isLocationTracking) {
        stopLocationTracking();
      }
    };
  }, [isConnected, userLocation]);

  // Update location in real-time when location changes
  useEffect(() => {
    if (location && isConnected && isLocationTracking) {
      updateLocation(location.latitude, location.longitude);
    }
  }, [location, isConnected, isLocationTracking, updateLocation]);

  // Merge database mechanics with real-time updates
  const allMechanics = mechanics.map(mechanic => {
    const realTimeUpdate = realTimeMechanics.get(mechanic._id);
    if (realTimeUpdate) {
      return {
        ...mechanic,
        location: {
          ...mechanic.location,
          latitude: realTimeUpdate.latitude,
          longitude: realTimeUpdate.longitude,
          isOnline: true,
          lastUpdated: new Date(realTimeUpdate.timestamp)
        },
        distance: userLocation ? calculateDistance(
          userLocation,
          { latitude: realTimeUpdate.latitude, longitude: realTimeUpdate.longitude }
        ) : mechanic.distance
      };
    }
    return mechanic;
  });

  return (
    <div className={`relative ${className}`}>
      {/* Map Controls */}
      <div className="absolute top-4 left-4 z-[1000] space-y-2">
        <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-medium">
                {allMechanics.length} mechanics within {radius}km
              </span>
              {isConnected && (
                <Badge variant="outline" className="text-green-600 border-green-600">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-1"></div>
                  Live
                </Badge>
              )}
            </div>
            
            <div className="space-y-2">
              <Button
                onClick={requestCurrentLocation}
                size="sm"
                variant="outline"
                className="w-full"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Navigation className="h-4 w-4 mr-2" />
                )}
                Update Location
              </Button>
              
              <Button
                onClick={isLocationTracking ? stopLocationTracking : startLocationTracking}
                size="sm"
                variant={isLocationTracking ? "destructive" : "default"}
                className="w-full"
                disabled={!isConnected || !userLocation}
              >
                {isLocationTracking ? (
                  <>
                    <AlertCircle className="h-4 w-4 mr-2" />
                    Stop Tracking
                  </>
                ) : (
                  <>
                    <Users className="h-4 w-4 mr-2" />
                    Start Live Tracking
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Legend */}
        <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
          <CardContent className="p-3">
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                <span>You (U)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-red-500 rounded-full border-2 border-white"></div>
                <span>Mechanics (M)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-400 rounded-full border-2 border-yellow-400"></div>
                <span>Selected</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Error Display */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-4 right-4 z-[1000]"
          >
            <Card className="bg-red-50 border-red-200">
              <CardContent className="p-3">
                <div className="flex items-center gap-2 text-red-700">
                  <AlertCircle className="h-4 w-4" />
                  <span className="text-sm">{error}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setError(null)}
                    className="h-6 w-6 p-0 text-red-700 hover:bg-red-100"
                  >
                    ×
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map Container */}
      <div style={{ height }} className="rounded-lg overflow-hidden">
        <MapContainer
          center={[mapCenter.latitude, mapCenter.longitude]}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
          zoomControl={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapBoundsHandler userLocation={userLocation} mechanics={allMechanics} />

          {/* User Location Marker */}
          {userLocation && (
            <Marker
              position={[userLocation.latitude, userLocation.longitude]}
              icon={createAnimatedIcon('U', '#22c55e', true, false)}
            >
              <Popup>
                <div className="p-2">
                  <div className="flex items-center gap-2 mb-2">
                    <UserIcon className="h-4 w-4 text-blue-600" />
                    <span className="font-medium">Your Location</span>
                  </div>
                  <p className="text-sm text-gray-600">
                    Lat: {userLocation.latitude.toFixed(6)}<br />
                    Lng: {userLocation.longitude.toFixed(6)}
                  </p>
                  {isLocationTracking && (
                    <Badge variant="outline" className="mt-2 text-green-600 border-green-600">
                      Live Tracking Active
                    </Badge>
                  )}
                </div>
              </Popup>
            </Marker>
          )}

          {/* Search Radius Circle */}
          {showRadius && userLocation && (
            <Circle
              center={[userLocation.latitude, userLocation.longitude]}
              radius={radius * 1000}
              fillColor="blue"
              fillOpacity={0.1}
              color="blue"
              weight={2}
            />
          )}

          {/* Mechanic Markers */}
          {allMechanics.map((mechanic) => (
            <Marker
              key={mechanic._id}
              position={[mechanic.location.latitude, mechanic.location.longitude]}
              icon={createAnimatedIcon(
                'M', 
                '#dc2626', 
                mechanic.location.isOnline,
                selectedMechanicId === mechanic._id
              )}
            >
              <Popup>
                <div className="p-3 min-w-[250px]">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-lg">
                        {mechanic.shopName || mechanic.name}
                      </h3>
                      {mechanic.shopName && (
                        <p className="text-sm text-gray-600">{mechanic.name}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {mechanic.location.isOnline && (
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      )}
                      <span className="text-xs text-gray-500">
                        {mechanic.location.isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>

                  {/* Distance */}
                  <div className="flex items-center gap-2 mb-3">
                    <MapPin className="h-4 w-4 text-gray-500" />
                    <span className="text-sm">
                      {formatDistance(mechanic.distance || 0)} away
                    </span>
                  </div>

                  {/* Rating and Stats */}
                  <div className="space-y-2 mb-3">
                    {mechanic.profile.rating && (
                      <div className="flex items-center gap-2">
                        <Star className="h-4 w-4 text-yellow-500 fill-current" />
                        <span className="text-sm">
                          {mechanic.profile.rating.toFixed(1)} ({mechanic.profile.completedJobs || 0} jobs)
                        </span>
                      </div>
                    )}
                    
                    {mechanic.profile.responseTime && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-gray-500" />
                        <span className="text-sm">
                          ~{mechanic.profile.responseTime} min response
                        </span>
                      </div>
                    )}

                    {mechanic.profile.specialties && mechanic.profile.specialties.length > 0 && (
                      <div className="flex items-center gap-2">
                        <Wrench className="h-4 w-4 text-gray-500" />
                        <div className="flex flex-wrap gap-1">
                          {mechanic.profile.specialties.slice(0, 2).map((specialty, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {specialty}
                            </Badge>
                          ))}
                          {mechanic.profile.specialties.length > 2 && (
                            <span className="text-xs text-gray-500">
                              +{mechanic.profile.specialties.length - 2} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Contact */}
                  {mechanic.phone && (
                    <div className="flex items-center gap-2 mb-3">
                      <Phone className="h-4 w-4 text-gray-500" />
                      <span className="text-sm">{mechanic.phone}</span>
                    </div>
                  )}

                  {/* Select Button */}
                  <Button
                    onClick={() => handleMechanicSelect(mechanic)}
                    className="w-full"
                    variant={selectedMechanicId === mechanic._id ? "secondary" : "default"}
                  >
                    {selectedMechanicId === mechanic._id ? (
                      <>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Selected
                      </>
                    ) : (
                      'Select Mechanic'
                    )}
                  </Button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}