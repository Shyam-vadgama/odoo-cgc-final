'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  MapPin, 
  Navigation, 
  Star, 
  Clock, 
  Shield, 
  Phone,
  Users,
  RefreshCw,
  Settings,
  AlertCircle,
  CheckCircle,
  Zap
} from 'lucide-react';
import { 
  suggestBestService, 
  generateExampleScenario,
  getCurrentLocation,
  ServiceSuggestionResult,
  ServiceProvider,
  Coordinates,
  formatDistance
} from '@/lib/location-utils';

interface SmartSuggestionProps {
  onServiceSelect?: (provider: ServiceProvider) => void;
  serviceType?: string;
  className?: string;
}

export function SmartServiceSuggestion({ 
  onServiceSelect, 
  serviceType,
  className = '' 
}: SmartSuggestionProps) {
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [suggestion, setSuggestion] = useState<ServiceSuggestionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [showExample, setShowExample] = useState(false);
  const [criteria] = useState({
    preferredRadius: 2,
    maxRadius: 10,
    weights: {
      distance: 0.4,
      rating: 0.3,
      responseTime: 0.2,
      reliability: 0.1
    }
  });

  // Get user's current location
  const handleGetLocation = async () => {
    setIsLoading(true);
    setError('');
    
    try {
      const location = await getCurrentLocation();
      setUserLocation(location);
      await fetchSuggestions(location);
    } catch (err: any) {
      setError(err.message || 'Unable to get your location');
      setIsLoading(false);
    }
  };

  // Fetch service suggestions from API
  const fetchSuggestions = async (location: Coordinates) => {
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
          preferredRadius: criteria.preferredRadius,
          maxRadius: criteria.maxRadius,
          weights: criteria.weights
        })
      });

      if (!response.ok) {
        throw new Error('Failed to get service suggestions');
      }

      const data = await response.json();
      setSuggestion(data.suggestion);
    } catch (err: any) {
      setError(err.message || 'Failed to get service suggestions');
    } finally {
      setIsLoading(false);
    }
  };

  // Demo with example scenario
  const handleRunExample = () => {
    const example = generateExampleScenario();
    setUserLocation(example.userLocation);
    
    const exampleSuggestion = suggestBestService(
      example.userLocation,
      example.providers,
      criteria
    );
    
    setSuggestion(exampleSuggestion);
    setShowExample(true);
    setError('');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'fallback':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
      case 'no_service':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <MapPin className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success': return 'bg-green-50 border-green-200';
      case 'fallback': return 'bg-yellow-50 border-yellow-200';
      case 'no_service': return 'bg-red-50 border-red-200';
      default: return 'bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-800 mb-2 flex items-center justify-center gap-2">
          <Zap className="h-6 w-6 text-blue-600" />
          Smart Service Suggestion
        </h2>
        <p className="text-gray-600">
          Find the best nearby service provider based on distance, rating, and response time
        </p>
      </div>

      {/* Controls */}
      <Card className="bg-white/80 backdrop-blur-sm">
        <CardContent className="p-6">
          <div className="flex flex-wrap gap-4 justify-center">
            <Button
              onClick={handleGetLocation}
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Getting Location...</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Navigation className="h-4 w-4" />
                  <span>Find Services Near Me</span>
                </div>
              )}
            </Button>
            
            <Button
              onClick={handleRunExample}
              variant="outline"
              className="border-purple-200 text-purple-700 hover:bg-purple-50"
            >
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                <span>Run Example Demo</span>
              </div>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* User Location */}
      {userLocation && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-blue-600" />
              <div>
                <p className="font-medium text-blue-800">
                  {showExample ? 'Example Location (Rajkot, Gujarat)' : 'Your Location'}
                </p>
                <p className="text-sm text-blue-600">
                  {userLocation.latitude.toFixed(6)}, {userLocation.longitude.toFixed(6)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error Message */}
      {error && (
        <Card className="bg-red-50 border-red-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 text-red-700">
              <AlertCircle className="h-5 w-5" />
              <p>{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Suggestion Result */}
      {suggestion && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Status Card */}
          <Card className={`${getStatusColor(suggestion.status)} border-2`}>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-3">
                {getStatusIcon(suggestion.status)}
                <div>
                  <span className="text-lg">Service Suggestion Result</span>
                  <Badge 
                    variant="secondary" 
                    className="ml-3 capitalize"
                  >
                    {suggestion.status.replace('_', ' ')}
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 leading-relaxed">{suggestion.message}</p>
              
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="text-center">
                  <p className="font-medium text-gray-600">Search Radius</p>
                  <p className="text-lg font-bold text-blue-600">{suggestion.searchRadius}km</p>
                </div>
                <div className="text-center">
                  <p className="font-medium text-gray-600">Total Found</p>
                  <p className="text-lg font-bold text-green-600">{suggestion.totalFound}</p>
                </div>
                <div className="text-center">
                  <p className="font-medium text-gray-600">Nearby (≤2km)</p>
                  <p className="text-lg font-bold text-purple-600">{suggestion.nearbyProviders.length}</p>
                </div>
                <div className="text-center">
                  <p className="font-medium text-gray-600">Extended (&gt;2km)</p>
                  <p className="text-lg font-bold text-orange-600">{suggestion.extendedProviders.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Best Match Card */}
          {suggestion.bestMatch && (
            <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200 border-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-green-800">
                  <Star className="h-6 w-6 text-yellow-500" />
                  <span>🏆 Best Match</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">
                      {suggestion.bestMatch.shopName || suggestion.bestMatch.name}
                    </h3>
                    <p className="text-gray-600">{suggestion.bestMatch.email}</p>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-blue-500" />
                      <div>
                        <p className="text-xs text-gray-500">Distance</p>
                        <p className="font-bold text-blue-700">
                          {formatDistance(suggestion.bestMatch.distance)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Star className="h-4 w-4 text-yellow-500" />
                      <div>
                        <p className="text-xs text-gray-500">Rating</p>
                        <p className="font-bold text-yellow-700">
                          {suggestion.bestMatch.profile.rating?.toFixed(1) || 'N/A'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-green-500" />
                      <div>
                        <p className="text-xs text-gray-500">Response</p>
                        <p className="font-bold text-green-700">
                          {suggestion.bestMatch.profile.responseTime || 'N/A'}min
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-purple-500" />
                      <div>
                        <p className="text-xs text-gray-500">Reliability</p>
                        <p className="font-bold text-purple-700">
                          {suggestion.bestMatch.profile.reliability?.toFixed(1) || 'N/A'}/10
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {suggestion.bestMatch.profile.specialties?.map((specialty, index) => (
                      <Badge key={index} variant="secondary">
                        {specialty}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex gap-3">
                    {suggestion.bestMatch.phone && (
                      <Button variant="outline" size="sm">
                        <Phone className="h-4 w-4 mr-2" />
                        Call Now
                      </Button>
                    )}
                    
                    <Button 
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => onServiceSelect?.(suggestion.bestMatch!)}
                    >
                      Request Service
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Alternative Options */}
          {(suggestion.nearbyProviders.length > 1 || suggestion.extendedProviders.length > 0) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-600" />
                  Alternative Options
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {/* Nearby alternatives */}
                  {suggestion.nearbyProviders.slice(1).map((provider) => (
                    <div key={provider._id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                      <div>
                        <p className="font-medium">{provider.shopName || provider.name}</p>
                        <p className="text-sm text-gray-600">
                          {formatDistance(provider.distance)} • ⭐ {provider.profile.rating?.toFixed(1) || 'N/A'}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-blue-700 border-blue-300">
                        Nearby
                      </Badge>
                    </div>
                  ))}
                  
                  {/* Extended alternatives */}
                  {suggestion.extendedProviders.slice(0, 3).map((provider) => (
                    <div key={provider._id} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                      <div>
                        <p className="font-medium">{provider.shopName || provider.name}</p>
                        <p className="text-sm text-gray-600">
                          {formatDistance(provider.distance)} • ⭐ {provider.profile.rating?.toFixed(1) || 'N/A'}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-orange-700 border-orange-300">
                        Extended
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>
      )}

      {/* Example Explanation */}
      {showExample && (
        <Card className="bg-purple-50 border-purple-200">
          <CardHeader>
            <CardTitle className="text-purple-800">📚 Example Scenario Explanation</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm text-purple-700">
              <p><strong>User Location:</strong> 22.4700, 70.0700 (Rajkot, Gujarat)</p>
              <p><strong>Available Providers:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li><strong>Quick Fix Auto:</strong> 22.4710, 70.0690 → ~1.2km (within 2km)</li>
                <li><strong>Road Rescue Services:</strong> 22.4740, 70.0750 → ~1.8km (within 2km)</li>
                <li><strong>Highway Heroes:</strong> 22.4900, 70.0900 → ~3.5km (beyond 2km)</li>
              </ul>
              <p><strong>Logic Applied:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Since Quick Fix Auto and Road Rescue Services are within 2km, they are prioritized</li>
                <li>Quick Fix Auto is selected as the best match (closest distance + good rating)</li>
                <li>Highway Heroes is shown as an extended option</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}