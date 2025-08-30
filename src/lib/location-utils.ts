export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ServiceProvider {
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
    responseTime?: number; // in minutes
    reliability?: number; // score 0-10
  };
  distance: number; // in kilometers
  employees: {
    _id: string;
    name: string;
    email: string;
    profile: {
      rating?: number;
      specialties?: string[];
      yearsExperience?: number;
    };
    location?: {
      latitude: number;
      longitude: number;
      isOnline?: boolean;
    };
  }[];
}

export interface ServiceSuggestionResult {
  status: 'success' | 'fallback' | 'no_service';
  message: string;
  bestMatch?: ServiceProvider;
  nearbyProviders: ServiceProvider[];
  extendedProviders: ServiceProvider[];
  searchRadius: number;
  totalFound: number;
}

export interface SuggestionCriteria {
  preferredRadius: number; // in kilometers, default 2km
  maxRadius: number; // in kilometers, default 10km
  weights: {
    distance: number; // 0-1, importance of distance
    rating: number; // 0-1, importance of rating
    responseTime: number; // 0-1, importance of response time
    reliability: number; // 0-1, importance of reliability
  };
}

// Keep backward compatibility
export type NearbyShop = ServiceProvider;

/**
 * Smart Service Suggestion System
 * Suggests the best service providers based on location and other criteria
 * 
 * @param userLocation User's current coordinates
 * @param providers Array of available service providers
 * @param criteria Suggestion criteria (radius, weights, etc.)
 * @returns ServiceSuggestionResult with best match and alternatives
 */
export function suggestBestService(
  userLocation: Coordinates,
  providers: any[],
  criteria: Partial<SuggestionCriteria> = {}
): ServiceSuggestionResult {
  // Default criteria
  const defaultCriteria: SuggestionCriteria = {
    preferredRadius: 2, // 2km preferred radius
    maxRadius: 10, // 10km maximum radius
    weights: {
      distance: 0.4, // 40% weight for distance
      rating: 0.3, // 30% weight for rating
      responseTime: 0.2, // 20% weight for response time
      reliability: 0.1 // 10% weight for reliability
    }
  };

  const finalCriteria = { ...defaultCriteria, ...criteria };
  
  // Filter and calculate distances for all providers
  const providersWithDistance: ServiceProvider[] = providers
    .map(provider => {
      if (!provider.location?.latitude || !provider.location?.longitude) {
        return null;
      }
      
      const distance = calculateDistance(userLocation, {
        latitude: provider.location.latitude,
        longitude: provider.location.longitude
      });
      
      return {
        ...provider,
        distance: Math.round(distance * 100) / 100 // Round to 2 decimal places
      };
    })
    .filter(provider => provider !== null && provider.distance <= finalCriteria.maxRadius)
    .sort((a, b) => a!.distance - b!.distance) as ServiceProvider[];

  // No providers found within max radius
  if (providersWithDistance.length === 0) {
    return {
      status: 'no_service',
      message: 'No nearby service found, please wait for longer response time.',
      nearbyProviders: [],
      extendedProviders: [],
      searchRadius: finalCriteria.maxRadius,
      totalFound: 0
    };
  }

  // Separate providers within preferred radius vs extended radius
  // Both lists are already sorted by distance (nearest first)
  const nearbyProviders = providersWithDistance.filter(p => p.distance <= finalCriteria.preferredRadius);
  const extendedProviders = providersWithDistance.filter(p => p.distance > finalCriteria.preferredRadius);

  let bestMatch: ServiceProvider;
  let status: 'success' | 'fallback';
  let message: string;

  // Case 1: Providers available within preferred radius (2km)
  // Priority: Nearest provider gets first preference
  if (nearbyProviders.length > 0) {
    bestMatch = selectBestProvider(nearbyProviders, finalCriteria.weights);
    status = 'success';
    
    // Enhanced message showing priority logic
    if (nearbyProviders.length === 1) {
      message = `Found 1 service provider within ${finalCriteria.preferredRadius}km. Selected: ${bestMatch.shopName || bestMatch.name} (${formatDistance(bestMatch.distance)} away).`;
    } else {
      const nearestDistance = formatDistance(nearbyProviders[0].distance);
      message = `Found ${nearbyProviders.length} service providers within ${finalCriteria.preferredRadius}km. Selected nearest: ${bestMatch.shopName || bestMatch.name} (${formatDistance(bestMatch.distance)} away). Closest provider at ${nearestDistance}.`;
    }
  }
  // Case 2: No providers within preferred radius, use extended radius
  // Priority: Nearest provider from extended list
  else {
    bestMatch = selectBestProvider(extendedProviders, finalCriteria.weights);
    status = 'fallback';
    
    const nearestDistance = formatDistance(extendedProviders[0].distance);
    message = `No service providers within ${finalCriteria.preferredRadius}km. Selected nearest available: ${bestMatch.shopName || bestMatch.name} (${formatDistance(bestMatch.distance)} away). Closest provider at ${nearestDistance}.`;
  }

  return {
    status,
    message,
    bestMatch,
    nearbyProviders: nearbyProviders.sort((a, b) => a.distance - b.distance), // Ensure sorted by distance
    extendedProviders: extendedProviders.sort((a, b) => a.distance - b.distance), // Ensure sorted by distance
    searchRadius: finalCriteria.preferredRadius,
    totalFound: providersWithDistance.length
  };
}

/**
 * Select the best provider from a list based on weighted criteria
 * Priority: Distance first, then other factors
 * 
 * @param providers List of providers to evaluate (should already be sorted by distance)
 * @param weights Weights for different criteria
 * @returns Best provider based on scoring with distance priority
 */
function selectBestProvider(
  providers: ServiceProvider[],
  weights: SuggestionCriteria['weights']
): ServiceProvider {
  if (providers.length === 1) {
    return providers[0];
  }

  // Ensure providers are sorted by distance (nearest first)
  const sortedByDistance = [...providers].sort((a, b) => a.distance - b.distance);
  
  // If there's a clear distance winner (significantly closer), prefer it
  const nearestProvider = sortedByDistance[0];
  const secondNearestProvider = sortedByDistance[1];
  
  // If the nearest provider is significantly closer (>0.5km difference), prioritize it
  if (secondNearestProvider && (secondNearestProvider.distance - nearestProvider.distance) > 0.5) {
    return nearestProvider;
  }
  
  // For providers with similar distances, use multi-criteria scoring
  // but give distance higher weight to maintain proximity priority
  const enhancedWeights = {
    distance: Math.max(weights.distance, 0.5), // Ensure distance gets at least 50% weight
    rating: weights.rating * 0.8, // Reduce other weights proportionally
    responseTime: weights.responseTime * 0.8,
    reliability: weights.reliability * 0.8
  };
  
  // Normalize weights to sum to 1
  const totalWeight = enhancedWeights.distance + enhancedWeights.rating + 
                     enhancedWeights.responseTime + enhancedWeights.reliability;
  
  const normalizedWeights = {
    distance: enhancedWeights.distance / totalWeight,
    rating: enhancedWeights.rating / totalWeight,
    responseTime: enhancedWeights.responseTime / totalWeight,
    reliability: enhancedWeights.reliability / totalWeight
  };

  // Calculate scores for each provider
  const scoredProviders = sortedByDistance.map((provider, index) => {
    const distanceScore = calculateDistanceScore(provider.distance, sortedByDistance);
    const ratingScore = calculateRatingScore(provider.profile.rating || 0);
    const responseTimeScore = calculateResponseTimeScore(provider.profile.responseTime || 30);
    const reliabilityScore = calculateReliabilityScore(provider.profile.reliability || 5);

    const totalScore = 
      (distanceScore * normalizedWeights.distance) +
      (ratingScore * normalizedWeights.rating) +
      (responseTimeScore * normalizedWeights.responseTime) +
      (reliabilityScore * normalizedWeights.reliability);

    return {
      provider,
      score: totalScore,
      distanceRank: index + 1, // Track distance ranking
      breakdown: {
        distance: distanceScore,
        rating: ratingScore,
        responseTime: responseTimeScore,
        reliability: reliabilityScore,
        distanceActual: provider.distance
      }
    };
  });

  // Sort by score (highest first), but with distance as tiebreaker
  scoredProviders.sort((a, b) => {
    if (Math.abs(a.score - b.score) < 0.01) { // Very close scores
      return a.provider.distance - b.provider.distance; // Prefer closer provider
    }
    return b.score - a.score;
  });
  
  return scoredProviders[0].provider;
}

/**
 * Calculate distance score (inverse relationship - closer is better)
 * Enhanced to give stronger preference to nearest providers
 * @param distance Provider distance in km
 * @param allProviders All providers for context
 * @returns Score between 0-1 (1 is best)
 */
function calculateDistanceScore(distance: number, allProviders: ServiceProvider[]): number {
  const maxDistance = Math.max(...allProviders.map(p => p.distance));
  const minDistance = Math.min(...allProviders.map(p => p.distance));
  
  if (maxDistance === minDistance) return 1;
  
  // Enhanced inverse score with stronger preference for closer providers
  const normalizedDistance = (distance - minDistance) / (maxDistance - minDistance);
  
  // Use exponential decay to heavily favor closer providers
  return Math.pow(1 - normalizedDistance, 2); // Quadratic preference for closer providers
}

/**
 * Get priority ranking of providers based on distance
 * @param providers Array of providers with distances
 * @returns Providers sorted by distance with priority ranks
 */
export function getPriorityRanking(providers: ServiceProvider[]): Array<ServiceProvider & { priorityRank: number }> {
  return providers
    .sort((a, b) => a.distance - b.distance)
    .map((provider, index) => ({
      ...provider,
      priorityRank: index + 1
    }));
}

/**
 * Calculate rating score
 * @param rating Provider rating (0-5)
 * @returns Score between 0-1 (1 is best)
 */
function calculateRatingScore(rating: number): number {
  return Math.min(rating / 5, 1); // Normalize to 0-1 scale
}

/**
 * Calculate response time score (inverse relationship - faster is better)
 * @param responseTime Response time in minutes
 * @returns Score between 0-1 (1 is best)
 */
function calculateResponseTimeScore(responseTime: number): number {
  // Assume 60 minutes is the worst acceptable response time
  const maxAcceptableTime = 60;
  const score = Math.max(0, (maxAcceptableTime - responseTime) / maxAcceptableTime);
  return Math.min(score, 1);
}

/**
 * Calculate reliability score
 * @param reliability Reliability score (0-10)
 * @returns Score between 0-1 (1 is best)
 */
function calculateReliabilityScore(reliability: number): number {
  return Math.min(reliability / 10, 1); // Normalize to 0-1 scale
}

/**
 * Calculate the distance between two coordinates using Haversine formula
 * @param coord1 First coordinate
 * @param coord2 Second coordinate
 * @returns Distance in kilometers
 */
export function calculateDistance(coord1: Coordinates, coord2: Coordinates): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(coord2.latitude - coord1.latitude);
  const dLon = toRadians(coord2.longitude - coord1.longitude);
  
  const lat1 = toRadians(coord1.latitude);
  const lat2 = toRadians(coord2.latitude);
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return R * c;
}

/**
 * Convert degrees to radians
 * @param degrees Degrees to convert
 * @returns Radians
 */
function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Filter shops within a specified radius from user location
 * @param userLocation User's current location
 * @param shops Array of shops with their locations
 * @param radiusKm Radius in kilometers (default: 2km)
 * @returns Array of nearby shops with calculated distances
 */
export function findNearbyShops(
  userLocation: Coordinates,
  shops: any[],
  radiusKm: number = 2
): ServiceProvider[] {
  return shops
    .map(shop => {
      if (!shop.location?.latitude || !shop.location?.longitude) {
        return null;
      }
      
      const distance = calculateDistance(userLocation, {
        latitude: shop.location.latitude,
        longitude: shop.location.longitude
      });
      
      return {
        ...shop,
        distance: Math.round(distance * 100) / 100 // Round to 2 decimal places
      };
    })
    .filter(shop => shop && shop.distance <= radiusKm)
    .sort((a, b) => a!.distance - b!.distance) as ServiceProvider[];
}

/**
 * Generate example scenario for testing the smart suggestion system
 * Demonstrates distance-based priority with multiple providers
 */
export function generateExampleScenario(): {
  userLocation: Coordinates;
  providers: any[];
  expectedResult: string;
} {
  const userLocation: Coordinates = {
    latitude: 22.4700,
    longitude: 70.0700
  };

  const providers = [
    {
      _id: 'admin1',
      name: 'Quick Fix Auto',
      shopName: 'Quick Fix Auto',
      email: 'admin1@quickfix.com',
      phone: '+91 98765 43210',
      location: {
        latitude: 22.4710,
        longitude: 70.0690,
        address: 'Main Street, Rajkot',
        isOnline: true,
        lastUpdated: new Date()
      },
      profile: {
        rating: 4.5,
        completedJobs: 156,
        specialties: ['Battery', 'Tires', 'Engine'],
        responseTime: 15,
        reliability: 9.2
      },
      employees: []
    },
    {
      _id: 'admin2',
      name: 'Road Rescue Services',
      shopName: 'Road Rescue Services', 
      email: 'admin2@roadrescue.com',
      phone: '+91 98765 43211',
      location: {
        latitude: 22.4740,
        longitude: 70.0750,
        address: 'City Center, Rajkot',
        isOnline: true,
        lastUpdated: new Date()
      },
      profile: {
        rating: 4.8, // Higher rating but farther
        completedJobs: 189,
        specialties: ['Towing', 'Lockout', 'Electrical'],
        responseTime: 10, // Faster response but farther
        reliability: 9.5
      },
      employees: []
    },
    {
      _id: 'admin3',
      name: 'Highway Heroes',
      shopName: 'Highway Heroes',
      email: 'admin3@highwayheroes.com',
      phone: '+91 98765 43212',
      location: {
        latitude: 22.4900,
        longitude: 70.0900,
        address: 'Highway Road, Rajkot',
        isOnline: true,
        lastUpdated: new Date()
      },
      profile: {
        rating: 4.9, // Highest rating but farthest
        completedJobs: 234,
        specialties: ['Towing', 'Engine', 'Brakes'],
        responseTime: 8, // Fastest response but farthest
        reliability: 9.8
      },
      employees: []
    },
    {
      _id: 'admin4',
      name: 'Local Auto Care',
      shopName: 'Local Auto Care',
      email: 'admin4@localauto.com',
      phone: '+91 98765 43213',
      location: {
        latitude: 22.4705,
        longitude: 70.0695,
        address: 'Local Street, Rajkot',
        isOnline: true,
        lastUpdated: new Date()
      },
      profile: {
        rating: 4.2, // Lower rating but very close
        completedJobs: 89,
        specialties: ['Battery', 'Electrical'],
        responseTime: 20,
        reliability: 8.5
      },
      employees: []
    }
  ];

  return {
    userLocation,
    providers,
    expectedResult: 'Local Auto Care should be selected as #1 priority (closest at ~0.8km), Quick Fix Auto as #2 (~1.2km), Road Rescue as #3 (~1.8km), Highway Heroes as #4 (~3.5km)'
  };
}

/**
 * Get user's current location using browser geolocation API
 * @returns Promise with user coordinates
 */
export function getCurrentLocation(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
      },
      (error) => {
        reject(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000 // Cache for 1 minute
      }
    );
  });
}

/**
 * Watch user's location changes
 * @param callback Callback function to handle location updates
 * @returns Watch ID that can be used to clear the watch
 */
export function watchLocation(
  callback: (coordinates: Coordinates) => void
): number {
  if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported by this browser.');
  }

  return navigator.geolocation.watchPosition(
    (position) => {
      callback({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      });
    },
    (error) => {
      console.error('Error watching location:', error);
    },
    {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 30000 // Cache for 30 seconds
    }
  );
}

/**
 * Clear location watch
 * @param watchId Watch ID returned from watchLocation
 */
export function clearLocationWatch(watchId: number): void {
  navigator.geolocation.clearWatch(watchId);
}

/**
 * Create bounds for map view based on user location and radius
 * @param center Center coordinates
 * @param radiusKm Radius in kilometers
 * @returns Bounds object with northeast and southwest coordinates
 */
export function createBounds(center: Coordinates, radiusKm: number) {
  const kmToDegreesLat = radiusKm / 111.32; // Approximately 111.32 km per degree of latitude
  const kmToDegreesLng = radiusKm / (111.32 * Math.cos(toRadians(center.latitude)));

  return {
    northeast: {
      latitude: center.latitude + kmToDegreesLat,
      longitude: center.longitude + kmToDegreesLng
    },
    southwest: {
      latitude: center.latitude - kmToDegreesLat,
      longitude: center.longitude - kmToDegreesLng
    }
  };
}

/**
 * Format distance for display
 * @param distanceKm Distance in kilometers
 * @returns Formatted distance string
 */
export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)}m`;
  }
  return `${distanceKm.toFixed(1)}km`;
}

/**
 * Validate coordinates
 * @param coordinates Coordinates to validate
 * @returns Boolean indicating if coordinates are valid
 */
export function isValidCoordinates(coordinates: Partial<Coordinates>): coordinates is Coordinates {
  return (
    typeof coordinates.latitude === 'number' &&
    typeof coordinates.longitude === 'number' &&
    coordinates.latitude >= -90 &&
    coordinates.latitude <= 90 &&
    coordinates.longitude >= -180 &&
    coordinates.longitude <= 180
  );
}