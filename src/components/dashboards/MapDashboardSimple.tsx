'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  MapPin, 
  Navigation, 
  Phone, 
  Star, 
  Users, 
  Clock,
  Wrench,
  Search,
  RefreshCw,
  Settings,
  User,
  AlertCircle
} from 'lucide-react';
import { useLocation, useNearbyShops, useRealTimeTracking } from '@/hooks/useLocation';
import { useSocket } from '@/components/providers/SocketProviderMock';
import { NearbyShop, formatDistance } from '@/lib/location-utils';

// Dynamic import to avoid SSR issues with Leaflet
const MapComponent = dynamic(() => import('@/components/common/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="h-[500px] bg-gray-100 rounded-lg flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-600 text-sm">Loading map...</p>
      </div>
    </div>
  )
});

interface MapDashboardProps {
  userRole: 'user' | 'mechanic' | 'admin';
}

export function MapDashboard({ userRole }: MapDashboardProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const [searchRadius, setSearchRadius] = useState(2);
  const [selectedShop, setSelectedShop] = useState<NearbyShop | null>(null);
  const [showLocationSettings, setShowLocationSettings] = useState(false);

  // Location tracking hooks
  const {
    location,
    error: locationError,
    loading: locationLoading,
    isWatching,
    getCurrentLocation,
    startWatching,
    stopWatching,
    updateLocation
  } = useLocation(true);

  // Nearby shops hook
  const {
    shops,
    loading: shopsLoading,
    error: shopsError,
    refreshShops,
    findShops
  } = useNearbyShops(location, {
    radius: searchRadius,
    autoRefresh: true,
    refreshInterval: 60000
  });

  // Real-time tracking hook
  const {
    isTracking,
    connectedUsers,
    startTracking,
    stopTracking,
    toggleTracking
  } = useRealTimeTracking({
    trackingEnabled: true
  });

  // Socket connection
  const { isConnected, onlineUsers } = useSocket();

  // Handle shop selection
  const handleShopSelect = (shop: NearbyShop) => {
    setSelectedShop(shop);
    router.push(`/request-service?shopId=${shop._id}`);
  };

  // Handle location update from map click
  const handleLocationUpdate = (newLocation: typeof location) => {
    if (newLocation) {
      updateLocation(newLocation);
      findShops(newLocation, searchRadius);
    }
  };

  // Manual refresh
  const handleRefresh = async () => {
    if (location) {
      await refreshShops();
    } else {
      await getCurrentLocation();
    }
  };

  // Update search when radius changes
  useEffect(() => {
    if (location) {
      findShops(location, searchRadius);
    }
  }, [searchRadius, location, findShops]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-orange-50 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">
                Nearby Service Map
              </h1>
              <p className="text-gray-600">
                Find roadside assistance providers within {searchRadius}km of your location
              </p>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowLocationSettings(!showLocationSettings)}
              >
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={locationLoading || shopsLoading}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${(locationLoading || shopsLoading) ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Status Cards */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6"
        >
          {/* Location Status */}
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Location</p>
                  <p className="text-lg font-bold text-gray-800">
                    {location ? 'Active' : 'Unknown'}
                  </p>
                </div>
                <div className={`w-3 h-3 rounded-full ${location ? 'bg-green-500' : 'bg-red-500'}`} />
              </div>
            </CardContent>
          </Card>

          {/* Nearby Shops */}
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Nearby Shops</p>
                  <p className="text-lg font-bold text-gray-800">{shops.length}</p>
                </div>
                <MapPin className="h-6 w-6 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          {/* Real-time Status */}
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Real-time</p>
                  <p className="text-lg font-bold text-gray-800">
                    {isConnected ? 'Connected' : 'Offline'}
                  </p>
                </div>
                <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
              </div>
            </CardContent>
          </Card>

          {/* Active Users */}
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Online Users</p>
                  <p className="text-lg font-bold text-gray-800">{onlineUsers.length}</p>
                </div>
                <Users className="h-6 w-6 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Map and Sidebar */}
        <div className="grid lg:grid-cols-4 gap-6">
          {/* Map */}
          <div className="lg:col-span-3">
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <MapPin className="w-5 h-5 text-blue-600" />
                  <span>Service Provider Map</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {locationError && (
                  <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center gap-2 text-red-600">
                      <AlertCircle className="h-4 w-4" />
                      <span className="text-sm">{locationError}</span>
                    </div>
                  </div>
                )}

                <div className="h-[500px] bg-gray-100 rounded-lg flex items-center justify-center">
                  <div className="text-center">
                    <MapPin className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">Map will load here</p>
                    <p className="text-sm text-gray-500">
                      Showing {shops.length} shops within {searchRadius}km
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Nearby Shops List */}
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Search className="w-5 h-5 text-blue-600" />
                  <span>Nearby Shops</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {shopsLoading ? (
                  <div className="text-center py-4">
                    <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <p className="text-sm text-gray-600">Searching...</p>
                  </div>
                ) : shops.length === 0 ? (
                  <div className="text-center py-6">
                    <MapPin className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-600 text-sm">
                      No shops found within {searchRadius}km
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      onClick={() => setSearchRadius(searchRadius * 2)}
                    >
                      Expand to {searchRadius * 2}km
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {shops.map((shop) => (
                      <div
                        key={shop._id}
                        className="p-3 border rounded-lg cursor-pointer hover:bg-gray-50"
                        onClick={() => handleShopSelect(shop)}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-medium text-gray-800 text-sm">
                            {shop.shopName || shop.name}
                          </h4>
                          <Badge variant="secondary" className="text-xs">
                            {formatDistance(shop.distance)}
                          </Badge>
                        </div>
                        
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs text-gray-600">
                            <Star className="h-3 w-3 text-yellow-500" />
                            <span>{shop.profile.rating?.toFixed(1) || 'N/A'}</span>
                            <Users className="h-3 w-3 ml-2" />
                            <span>{shop.employees.length} mechanics</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}