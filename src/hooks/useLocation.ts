import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useSocket } from '@/components/providers/SocketProvider';
import { 
  getCurrentLocation, 
  watchLocation, 
  clearLocationWatch,
  Coordinates,
  NearbyShop,
  findNearbyShops,
  isValidCoordinates
} from '@/lib/location-utils';

interface UseLocationReturn {
  location: Coordinates | null;
  error: string | null;
  loading: boolean;
  accuracy: number | null;
  lastUpdated: Date | null;
  isWatching: boolean;
  
  // Actions
  getCurrentLocation: () => Promise<void>;
  startWatching: () => void;
  stopWatching: () => void;
  updateLocation: (coords: Coordinates) => void;
}

export function useLocation(autoStart: boolean = false): UseLocationReturn {
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isWatching, setIsWatching] = useState(false);
  
  const watchIdRef = useRef<number | null>(null);
  const { updateLocation: socketUpdateLocation } = useSocket();

  // Get current location once
  const handleGetCurrentLocation = useCallback(async () => {
    if (loading) return;
    
    setLoading(true);
    setError(null);

    try {
      const coords = await getCurrentLocation();
      setLocation(coords);
      setLastUpdated(new Date());
      
      // Update via socket if available
      socketUpdateLocation(coords.latitude, coords.longitude);
      
      // Also update via API
      await fetch('/api/location/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude: coords.latitude,
          longitude: coords.longitude,
          isOnline: true
        }),
      });
    } catch (err: any) {
      setError(err.message || 'Failed to get location');
    } finally {
      setLoading(false);
    }
  }, [loading, socketUpdateLocation]);

  // Start watching location changes
  const startWatching = useCallback(() => {
    if (isWatching || !navigator.geolocation) return;

    setError(null);
    setIsWatching(true);

    try {
      const watchId = watchLocation((coords) => {
        setLocation(coords);
        setLastUpdated(new Date());
        
        // Update via socket
        socketUpdateLocation(coords.latitude, coords.longitude);
        
        // Throttled API updates (every 30 seconds)
        const now = Date.now();
        const lastApiUpdate = localStorage.getItem('lastLocationApiUpdate');
        if (!lastApiUpdate || now - parseInt(lastApiUpdate) > 30000) {
          fetch('/api/location/update', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              latitude: coords.latitude,
              longitude: coords.longitude,
              isOnline: true
            }),
          }).catch(console.error);
          
          localStorage.setItem('lastLocationApiUpdate', now.toString());
        }
      });

      watchIdRef.current = watchId;
    } catch (err: any) {
      setError(err.message || 'Failed to start watching location');
      setIsWatching(false);
    }
  }, [isWatching, socketUpdateLocation]);

  // Stop watching location changes
  const stopWatching = useCallback(() => {
    if (!isWatching || watchIdRef.current === null) return;

    clearLocationWatch(watchIdRef.current);
    watchIdRef.current = null;
    setIsWatching(false);
  }, [isWatching]);

  // Manual location update
  const updateLocation = useCallback((coords: Coordinates) => {
    if (!isValidCoordinates(coords)) {
      setError('Invalid coordinates provided');
      return;
    }

    setLocation(coords);
    setLastUpdated(new Date());
    setError(null);
    
    // Update via socket
    socketUpdateLocation(coords.latitude, coords.longitude);
    
    // Update via API
    fetch('/api/location/update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        latitude: coords.latitude,
        longitude: coords.longitude,
        isOnline: true
      }),
    }).catch(console.error);
  }, [socketUpdateLocation]);

  // Auto-start location watching if requested
  useEffect(() => {
    if (autoStart && !isWatching) {
      startWatching();
    }

    // Cleanup on unmount
    return () => {
      if (watchIdRef.current !== null) {
        clearLocationWatch(watchIdRef.current);
      }
    };
  }, [autoStart, startWatching, isWatching]);

  return {
    location,
    error,
    loading,
    accuracy,
    lastUpdated,
    isWatching,
    getCurrentLocation: handleGetCurrentLocation,
    startWatching,
    stopWatching,
    updateLocation
  };
}

interface UseNearbyShopsOptions {
  radius?: number;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

interface UseNearbyShopsReturn {
  shops: NearbyShop[];
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  
  // Actions
  refreshShops: () => Promise<void>;
  findShops: (location: Coordinates, radius?: number) => Promise<void>;
}

export function useNearbyShops(
  userLocation: Coordinates | null,
  options: UseNearbyShopsOptions = {}
): UseNearbyShopsReturn {
  const { radius = 2, autoRefresh = true, refreshInterval = 60000 } = options;
  const { data: session } = useSession();
  
  const [shops, setShops] = useState<NearbyShop[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  
  const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Find nearby shops
  const findShops = useCallback(async (location: Coordinates, searchRadius: number = radius) => {
    if (!session || loading) return;
    
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/location/nearby', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude: location.latitude,
          longitude: location.longitude,
          radius: searchRadius
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch nearby shops: ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.success) {
        setShops(data.data.shops || []);
        setLastUpdated(new Date());
      } else {
        throw new Error(data.error || 'Failed to get nearby shops');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to find nearby shops');
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, [session, loading, radius]);

  // Refresh shops with current location
  const refreshShops = useCallback(async () => {
    if (userLocation) {
      await findShops(userLocation, radius);
    }
  }, [userLocation, findShops, radius]);

  // Auto-refresh shops when location changes
  useEffect(() => {
    if (userLocation && autoRefresh) {
      findShops(userLocation, radius);
    }
  }, [userLocation, autoRefresh, findShops, radius]);

  // Set up auto-refresh interval
  useEffect(() => {
    if (autoRefresh && refreshInterval > 0) {
      refreshIntervalRef.current = setInterval(refreshShops, refreshInterval);
      
      return () => {
        if (refreshIntervalRef.current) {
          clearInterval(refreshIntervalRef.current);
        }
      };
    }
  }, [autoRefresh, refreshInterval, refreshShops]);

  return {
    shops,
    loading,
    error,
    lastUpdated,
    refreshShops,
    findShops
  };
}

interface UseRealTimeTrackingOptions {
  trackingEnabled?: boolean;
  updateInterval?: number;
}

interface UseRealTimeTrackingReturn {
  isTracking: boolean;
  connectedUsers: any[];
  
  // Actions
  startTracking: () => void;
  stopTracking: () => void;
  toggleTracking: () => void;
}

export function useRealTimeTracking(options: UseRealTimeTrackingOptions = {}): UseRealTimeTrackingReturn {
  const { trackingEnabled = false, updateInterval = 10000 } = options;
  const { 
    isConnected, 
    onlineUsers, 
    subscribeToLocationUpdates, 
    unsubscribeFromLocationUpdates 
  } = useSocket();
  const { location, startWatching, stopWatching, isWatching } = useLocation();
  
  const [isTracking, setIsTracking] = useState(trackingEnabled);
  const [connectedUsers, setConnectedUsers] = useState<any[]>([]);
  
  // Handle location updates from other users
  const handleLocationUpdate = useCallback((update: any) => {
    setConnectedUsers(prev => {
      const filtered = prev.filter(user => user.userId !== update.userId);
      return [...filtered, update];
    });
  }, []);

  // Start real-time tracking
  const startTracking = useCallback(() => {
    if (!isConnected) {
      console.warn('Socket not connected, cannot start tracking');
      return;
    }

    setIsTracking(true);
    startWatching();
    subscribeToLocationUpdates(handleLocationUpdate);
  }, [isConnected, startWatching, subscribeToLocationUpdates, handleLocationUpdate]);

  // Stop real-time tracking
  const stopTracking = useCallback(() => {
    setIsTracking(false);
    stopWatching();
    unsubscribeFromLocationUpdates(handleLocationUpdate);
    setConnectedUsers([]);
  }, [stopWatching, unsubscribeFromLocationUpdates, handleLocationUpdate]);

  // Toggle tracking
  const toggleTracking = useCallback(() => {
    if (isTracking) {
      stopTracking();
    } else {
      startTracking();
    }
  }, [isTracking, startTracking, stopTracking]);

  // Auto-start tracking if enabled
  useEffect(() => {
    if (trackingEnabled && isConnected && !isTracking) {
      startTracking();
    }

    return () => {
      if (isTracking) {
        stopTracking();
      }
    };
  }, [trackingEnabled, isConnected]);

  // Update connected users from socket context
  useEffect(() => {
    setConnectedUsers(onlineUsers);
  }, [onlineUsers]);

  return {
    isTracking,
    connectedUsers,
    startTracking,
    stopTracking,
    toggleTracking
  };
}