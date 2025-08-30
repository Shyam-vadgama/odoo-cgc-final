import { 
  suggestBestService, 
  generateExampleScenario,
  calculateDistance,
  ServiceSuggestionResult
} from '../location-utils';

describe('Smart Service Suggestion System', () => {
  test('should calculate distance correctly using Haversine formula', () => {
    const rajkotCenter = { latitude: 22.4700, longitude: 70.0700 };
    const shopLocation = { latitude: 22.4710, longitude: 70.0690 };
    
    const distance = calculateDistance(rajkotCenter, shopLocation);
    
    // Distance should be approximately 1.2km
    expect(distance).toBeGreaterThan(1.0);
    expect(distance).toBeLessThan(1.5);
  });

  test('should suggest best service within 2km radius', () => {
    const { userLocation, providers } = generateExampleScenario();
    
    const suggestion = suggestBestService(userLocation, providers);
    
    expect(suggestion.status).toBe('success');
    expect(suggestion.bestMatch).toBeDefined();
    expect(suggestion.bestMatch?.shopName).toBe('Quick Fix Auto');
    expect(suggestion.nearbyProviders).toHaveLength(2); // Quick Fix Auto and Road Rescue Services
    expect(suggestion.extendedProviders).toHaveLength(1); // Highway Heroes
  });

  test('should fallback to extended radius when no providers within 2km', () => {
    const userLocation = { latitude: 22.5000, longitude: 70.1000 }; // Far from example providers
    const { providers } = generateExampleScenario();
    
    const suggestion = suggestBestService(userLocation, providers, {
      preferredRadius: 1, // Very small radius
      maxRadius: 10
    });
    
    expect(suggestion.status).toBe('fallback');
    expect(suggestion.bestMatch).toBeDefined();
    expect(suggestion.nearbyProviders).toHaveLength(0);
    expect(suggestion.extendedProviders.length).toBeGreaterThan(0);
  });

  test('should return no service when no providers within max radius', () => {
    const userLocation = { latitude: 25.0000, longitude: 75.0000 }; // Very far location
    const { providers } = generateExampleScenario();
    
    const suggestion = suggestBestService(userLocation, providers, {
      preferredRadius: 2,
      maxRadius: 5 // Small max radius
    });
    
    expect(suggestion.status).toBe('no_service');
    expect(suggestion.bestMatch).toBeUndefined();
    expect(suggestion.totalFound).toBe(0);
  });

  test('should prioritize based on weighted criteria', () => {
    const { userLocation, providers } = generateExampleScenario();
    
    // Test with distance-heavy weighting
    const distanceWeightedSuggestion = suggestBestService(userLocation, providers, {
      weights: {
        distance: 0.8,
        rating: 0.1,
        responseTime: 0.05,
        reliability: 0.05
      }
    });
    
    // Should still pick Quick Fix Auto (closest)
    expect(distanceWeightedSuggestion.bestMatch?.shopName).toBe('Quick Fix Auto');
    
    // Test with rating-heavy weighting (but still within 2km radius)
    const ratingWeightedSuggestion = suggestBestService(userLocation, providers, {
      weights: {
        distance: 0.1,
        rating: 0.8,
        responseTime: 0.05,
        reliability: 0.05
      }
    });
    
    // Should still prioritize within 2km, so Quick Fix Auto or Road Rescue Services
    expect(['Quick Fix Auto', 'Road Rescue Services']).toContain(
      ratingWeightedSuggestion.bestMatch?.shopName
    );
  });

  test('should handle empty providers array', () => {
    const userLocation = { latitude: 22.4700, longitude: 70.0700 };
    
    const suggestion = suggestBestService(userLocation, []);
    
    expect(suggestion.status).toBe('no_service');
    expect(suggestion.bestMatch).toBeUndefined();
    expect(suggestion.totalFound).toBe(0);
  });

  test('should validate coordinate bounds', () => {
    const userLocation = { latitude: 22.4700, longitude: 70.0700 };
    const invalidProviders = [
      {
        _id: 'invalid1',
        name: 'Invalid Shop',
        location: {
          latitude: null, // Invalid
          longitude: 70.0700
        },
        profile: { rating: 4.0 }
      },
      {
        _id: 'invalid2',
        name: 'Another Invalid Shop',
        location: {
          latitude: 22.4700,
          longitude: undefined // Invalid
        },
        profile: { rating: 4.0 }
      }
    ];
    
    const suggestion = suggestBestService(userLocation, invalidProviders);
    
    expect(suggestion.status).toBe('no_service');
    expect(suggestion.totalFound).toBe(0);
  });

  test('example scenario should match expected distances', () => {
    const { userLocation, providers, expectedResult } = generateExampleScenario();
    
    // Calculate actual distances
    const quickFixDistance = calculateDistance(userLocation, {
      latitude: providers[0].location.latitude,
      longitude: providers[0].location.longitude
    });
    
    const roadRescueDistance = calculateDistance(userLocation, {
      latitude: providers[1].location.latitude,
      longitude: providers[1].location.longitude
    });
    
    const highwayHeroesDistance = calculateDistance(userLocation, {
      latitude: providers[2].location.latitude,
      longitude: providers[2].location.longitude
    });
    
    // Verify expected distances
    expect(quickFixDistance).toBeCloseTo(1.2, 1); // ~1.2km
    expect(roadRescueDistance).toBeCloseTo(1.8, 1); // ~1.8km
    expect(highwayHeroesDistance).toBeCloseTo(3.5, 1); // ~3.5km
    
    // Verify Quick Fix Auto is closest
    expect(quickFixDistance).toBeLessThan(roadRescueDistance);
    expect(roadRescueDistance).toBeLessThan(highwayHeroesDistance);
    
    console.log('Expected result:', expectedResult);
  });
});