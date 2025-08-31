'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents } from 'react-leaflet';
import { Icon, divIcon, LatLngBoundsExpression } from 'leaflet';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { NearbyShop, Coordinates, formatDistance } from '@/lib/location-utils';
import { MapPin, Navigation, Phone, Star, Users, Clock, Wrench } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

// Fix for default markers in Next.js
delete (Icon.Default.prototype as any)._getIconUrl;
Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom icons for different user types
const createCustomIcon = (type: 'user' | 'shop' | 'mechanic', isOnline: boolean = true) => {
  const colors = {
    user: isOnline ? '#3b82f6' : '#6b7280',
    shop: isOnline ? '#059669' : '#6b7280',
    mechanic: isOnline ? '#dc2626' : '#6b7280'
  };

  const size = type === 'user' ? 25 : 30;
  
  return divIcon({
    html: `
      <div style="
        background-color: ${colors[type]};
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 12px;
        font-weight: bold;
      ">
        ${type === 'user' ? '👤' : type === 'shop' ? '🏪' : '🔧'}
      </div>
    `,
    className: 'custom-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
};

interface MapComponentProps {
  userLocation: Coordinates | null;
  nearbyShops?: NearbyShop[];
  mechanics?: any[];
  onLocationUpdate?: (location: Coordinates) => void;
  onShopSelect?: (shop: NearbyShop) => void;
  radius?: number;
  showRadius?: boolean;
  allowLocationUpdate?: boolean;
  className?: string;
  height?: string;
}

// Component to handle map click events
function MapClickHandler({ onLocationUpdate }: { onLocationUpdate?: (location: Coordinates) => void }) {
  useMapEvents({
    click: (e) => {
      if (onLocationUpdate) {
        onLocationUpdate({
          latitude: e.latlng.lat,
          longitude: e.latlng.lng
        });
      }
    },
  });
  return null;
}

// Component to fit bounds automatically
function MapBoundsHandler({ 
  userLocation, 
  nearbyShops,
  mechanics
}: { 
  userLocation: Coordinates | null; 
  nearbyShops: NearbyShop[],
  mechanics: any[]
}) {
  const map = useMap();

  useEffect(() => {
    if (userLocation && (nearbyShops.length > 0 || mechanics.length > 0)) {
      const bounds: LatLngBoundsExpression = [
        [userLocation.latitude, userLocation.longitude],
        ...nearbyShops.map(shop => [shop.location.latitude, shop.location.longitude] as [number, number]),
        // FIX #1: Filter mechanics to ensure location data exists before creating bounds
        ...mechanics
          .filter(mechanic => 
            mechanic && 
            mechanic.location && 
            Array.isArray(mechanic.location.coordinates) && 
            mechanic.location.coordinates.length >= 2
          )
          .map(mechanic => [mechanic.location.coordinates[1], mechanic.location.coordinates[0]] as [number, number])
      ];
      // Only fit bounds if there's more than just the user's location
      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    } else if (userLocation) {
      map.setView([userLocation.latitude, userLocation.longitude], 13);
    }
  }, [map, userLocation, nearbyShops, mechanics]);

  return null;
}

export default function MapComponent({
  userLocation,
  nearbyShops = [],
  mechanics = [],
  onLocationUpdate,
  onShopSelect,
  radius = 2,
  showRadius = true,
  allowLocationUpdate = false,
  className = '',
  height = '500px'
}: MapComponentProps) {
  const [selectedShop, setSelectedShop] = useState<NearbyShop | null>(null);
  const mapRef = useRef<any>(null);

  // Default center (you can adjust this to your preferred location)
  const defaultCenter: Coordinates = {
    latitude: 40.7128,
    longitude: -74.0060 // New York City
  };

  const mapCenter = userLocation || defaultCenter;

  const handleShopClick = (shop: NearbyShop) => {
    setSelectedShop(shop);
    if (onShopSelect) {
      onShopSelect(shop);
    }
  };

  const requestCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          if (onLocationUpdate) {
            onLocationUpdate(newLocation);
          }
        },
        (error) => {
          console.error('Error getting location:', error);
          alert('Unable to get your current location. Please check your browser permissions.');
        }
      );
    } else {
      alert('Geolocation is not supported by this browser.');
    }
  };

  return (
    <div className={`relative ${className}`}>
      <div className="absolute top-4 left-4 z-[1000]">
        <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-medium">
                {nearbyShops.length} shops within {radius}km
              </span>
            </div>
            {allowLocationUpdate && (
              <Button
                onClick={requestCurrentLocation}
                size="sm"
                variant="outline"
                className="w-full"
              >
                <Navigation className="h-4 w-4 mr-2" />
                Update Location
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <div style={{ height }} className="rounded-lg overflow-hidden">
        <MapContainer
          ref={mapRef}
          center={[mapCenter.latitude, mapCenter.longitude]}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
          zoomControl={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Map click handler */}
          {allowLocationUpdate && (
            <MapClickHandler onLocationUpdate={onLocationUpdate} />
          )}

          {/* Auto bounds */}
          <MapBoundsHandler userLocation={userLocation} nearbyShops={nearbyShops} mechanics={mechanics} />

          {/* User location marker */}
          {userLocation && (
            <>
              <Marker
                position={[userLocation.latitude, userLocation.longitude]}
                icon={createCustomIcon('user', true)}
              >
                <Popup>
                  <div className="text-center p-2">
                    <h3 className="font-semibold text-blue-600">Your Location</h3>
                    <p className="text-sm text-gray-600">
                      {userLocation.latitude.toFixed(6)}, {userLocation.longitude.toFixed(6)}
                    </p>
                  </div>
                </Popup>
              </Marker>

              {/* Radius circle */}
              {showRadius && (
                <Circle
                  center={[userLocation.latitude, userLocation.longitude]}
                  radius={radius * 1000} // Convert km to meters
                  color="#3b82f6"
                  fillColor="#3b82f6"
                  fillOpacity={0.1}
                  weight={2}
                />
              )}
            </>
          )}

          {/* Shop markers */}
          {nearbyShops.map((shop) => (
            <Marker
              key={shop._id}
              position={[shop.location.latitude, shop.location.longitude]}
              icon={createCustomIcon('shop', shop.location.isOnline)}
              eventHandlers={{
                click: () => handleShopClick(shop),
              }}
            >
              <Popup>
                <ShopPopup shop={shop} />
              </Popup>
            </Marker>
          ))}

          {/* Mechanic markers (standalone) */}
          {/* FIX #2: Filter mechanics to ensure location data exists before rendering a Marker */}
          {mechanics
            .filter(mechanic => 
              mechanic && 
              mechanic.location && 
              Array.isArray(mechanic.location.coordinates) && 
              mechanic.location.coordinates.length >= 2
            )
            .map((mechanic) => (
              <Marker
                key={mechanic._id}
                position={[mechanic.location.coordinates[1], mechanic.location.coordinates[0]]}
                icon={createCustomIcon('mechanic', mechanic.isAvailable)}
              >
                <Popup>
                  <MechanicPopup mechanic={mechanic} shopName={mechanic.shopName || 'Independent'} />
                </Popup>
              </Marker>
          ))}

          {/* Mechanic markers (if they have locations) */}
          {nearbyShops.flatMap(shop => 
            shop.employees
              .filter(employee => employee.location)
              .map(employee => (
                <Marker
                  key={employee._id}
                  position={[employee.location!.latitude, employee.location!.longitude]}
                  icon={createCustomIcon('mechanic', employee.location?.isOnline)}
                >
                  <Popup>
                    <MechanicPopup mechanic={employee} shopName={shop.shopName || shop.name} />
                  </Popup>
                </Marker>
              ))
          )}
        </MapContainer>
      </div>

      {/* Selected shop details */}
      {selectedShop && (
        <div className="absolute bottom-4 left-4 right-4 z-[1000]">
          <Card className="bg-white shadow-lg">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-lg">
                    {selectedShop.shopName || selectedShop.name}
                  </CardTitle>
                  <p className="text-sm text-gray-600 flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {formatDistance(selectedShop.distance)} away
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedShop(null)}
                >
                  ×
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-yellow-500" />
                  <span>{selectedShop.profile?.rating?.toFixed(1) || 'N/A'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-blue-500" />
                  <span>{selectedShop.employees.length} employees</span>
                </div>
                {selectedShop.phone && (
                  <div className="flex items-center gap-2 col-span-2">
                    <Phone className="h-4 w-4 text-green-500" />
                    <span>{selectedShop.phone}</span>
                  </div>
                )}
              </div>
              
              {selectedShop.employees.length > 0 && (
                <div className="mt-3">
                  <h4 className="font-medium text-sm mb-2">Available Mechanics:</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedShop.employees.slice(0, 3).map(employee => (
                      <Badge key={employee._id} variant="secondary" className="text-xs">
                        {employee.name}
                      </Badge>
                    ))}
                    {selectedShop.employees.length > 3 && (
                      <Badge variant="outline" className="text-xs">
                        +{selectedShop.employees.length - 3} more
                      </Badge>
                    )}
                  </div>
                </div>
              )}

              <Button 
                className="w-full mt-3" 
                onClick={() => onShopSelect?.(selectedShop)}
              >
                Request Service
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// Shop popup component
function ShopPopup({ shop }: { shop: NearbyShop }) {
  return (
    <div className="min-w-[250px] p-2">
      <h3 className="font-bold text-lg mb-2">{shop.shopName || shop.name}</h3>
      
      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-gray-500" />
          <span>{formatDistance(shop.distance)} away</span>
        </div>
        
        <div className="flex items-center gap-2">
          <Star className="h-4 w-4 text-yellow-500" />
          <span>{shop.profile?.rating?.toFixed(1) || 'Not rated'}</span>
        </div>

        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-blue-500" />
          <span>{shop.employees.length} mechanics</span>
        </div>

        {shop.profile?.completedJobs && (
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-green-500" />
            <span>{shop.profile.completedJobs} jobs completed</span>
          </div>
        )}

        {shop.phone && (
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-gray-500" />
            <span className="text-blue-600">{shop.phone}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div 
            className={`h-2 w-2 rounded-full ${
              shop.location.isOnline ? 'bg-green-500' : 'bg-gray-400'
            }`}
          />
          <span className="text-xs">
            {shop.location.isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      {shop.employees.length > 0 && (
        <div className="mt-3 pt-3 border-t">
          <h4 className="font-medium text-sm mb-2">Mechanics:</h4>
          <div className="space-y-1">
            {shop.employees.slice(0, 2).map(mechanic => (
              <div key={mechanic._id} className="text-xs flex justify-between">
                <span>{mechanic.name}</span>
                <span className="text-gray-500">
                  ⭐ {mechanic.profile?.rating?.toFixed(1) || 'N/A'}
                </span>
              </div>
            ))}
            {shop.employees.length > 2 && (
              <div className="text-xs text-gray-500">
                +{shop.employees.length - 2} more mechanics
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Mechanic popup component
function MechanicPopup({ 
  mechanic, 
  shopName 
}: { 
  mechanic: NearbyShop['employees'][0]; 
  shopName: string 
}) {
  return (
    <div className="min-w-[200px] p-2">
      <h3 className="font-bold mb-1">{mechanic.name}</h3>
      <p className="text-sm text-gray-600 mb-2">{shopName}</p>
      
      <div className="space-y-1 text-sm">
        <div className="flex items-center gap-2">
          <Star className="h-3 w-3 text-yellow-500" />
          <span>{mechanic.profile?.rating?.toFixed(1) || 'Not rated'}</span>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="h-3 w-3 text-blue-500" />
          <span>{mechanic.profile?.yearsExperience || 0} years exp.</span>
        </div>

        {mechanic.profile?.specialties && mechanic.profile.specialties.length > 0 && (
          <div className="mt-2">
            <div className="text-xs font-medium mb-1">Specialties:</div>
            <div className="flex flex-wrap gap-1">
              {mechanic.profile.specialties.slice(0, 3).map(specialty => (
                <Badge key={specialty} variant="secondary" className="text-xs px-2 py-0">
                  {specialty}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 mt-2">
          <div 
            className={`h-2 w-2 rounded-full ${
              mechanic.location?.isOnline ? 'bg-green-500' : 'bg-gray-400'
            }`}
          />
          <span className="text-xs">
            {mechanic.location?.isOnline ? 'Available' : 'Offline'}
          </span>
        </div>
      </div>
    </div>
  );
}