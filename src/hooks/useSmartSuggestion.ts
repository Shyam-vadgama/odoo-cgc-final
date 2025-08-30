'use client';

import { useState, useCallback } from 'react';
import { 
  ServiceSuggestionResult, 
  ServiceProvider, 
  Coordinates,
  SuggestionCriteria
} from '@/lib/location-utils';

interface UseSmartSuggestionOptions {
  preferredRadius?: number;
  maxRadius?: number;
  weights?: SuggestionCriteria['weights'];
  serviceType?: string;
}

interface UseSmartSuggestionReturn {
  suggestion: ServiceSuggestionResult | null;
  isLoading: boolean;
  error: string | null;
  getSuggestion: (location: Coordinates) => Promise<void>;
  clearSuggestion: () => void;
  retry: () => Promise<void>;
}

export function useSmartSuggestion(
  options: UseSmartSuggestionOptions = {}
): UseSmartSuggestionReturn {
  const [suggestion, setSuggestion] = useState<ServiceSuggestionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastLocation, setLastLocation] = useState<Coordinates | null>(null);

  const {
    preferredRadius = 2,
    maxRadius = 10,
    weights = {
      distance: 0.4,
      rating: 0.3,
      responseTime: 0.2,
      reliability: 0.1
    },
    serviceType
  } = options;

  const getSuggestion = useCallback(async (location: Coordinates) => {
    setIsLoading(true);
    setError(null);
    setLastLocation(location);

    try {
      const response = await fetch('/api/services/suggest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude: location.latitude,
          longitude: location.longitude,
          serviceType,
          preferredRadius,
          maxRadius,
          weights
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get service suggestions');
      }

      const data = await response.json();
      setSuggestion(data.suggestion);
    } catch (err: any) {
      setError(err.message || 'Failed to get service suggestions');
      setSuggestion(null);
    } finally {
      setIsLoading(false);
    }
  }, [preferredRadius, maxRadius, weights, serviceType]);

  const clearSuggestion = useCallback(() => {
    setSuggestion(null);
    setError(null);
    setLastLocation(null);
  }, []);

  const retry = useCallback(async () => {
    if (lastLocation) {
      await getSuggestion(lastLocation);
    }
  }, [getSuggestion, lastLocation]);

  return {
    suggestion,
    isLoading,
    error,
    getSuggestion,
    clearSuggestion,
    retry
  };
}

// Hook for getting nearby service providers (simpler version)
export function useNearbyProviders(options: UseSmartSuggestionOptions = {}) {
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { maxRadius = 10, serviceType } = options;

  const getProviders = useCallback(async (location: Coordinates) => {
    setIsLoading(true);
    setError(null);

    try {
      const url = new URL('/api/services/suggest', window.location.origin);
      url.searchParams.set('latitude', location.latitude.toString());
      url.searchParams.set('longitude', location.longitude.toString());
      url.searchParams.set('radius', maxRadius.toString());
      if (serviceType) {
        url.searchParams.set('serviceType', serviceType);
      }

      const response = await fetch(url.toString());

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get service providers');
      }

      const data = await response.json();
      setProviders(data.providers || []);
    } catch (err: any) {
      setError(err.message || 'Failed to get service providers');
      setProviders([]);
    } finally {
      setIsLoading(false);
    }
  }, [maxRadius, serviceType]);

  return {
    providers,
    isLoading,
    error,
    getProviders
  };
}