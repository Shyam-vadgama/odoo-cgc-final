'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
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
  Zap,
  ExternalLink,
  ArrowRight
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
  // Enhanced props for service request integration
  showServiceRequestOption?: boolean;
  showInvitationOption?: boolean; // NEW: Enable invitation flow
  serviceRequestData?: {
    service: {
      type: string;
      description: string;
      urgency?: 'low' | 'medium' | 'high' | 'emergency';
    };
    vehicle?: {
      make: string;
      model: string;
      year: number;
      color: string;
      licensePlate: string;
    };
    location?: {
      address: string;
      landmark?: string;
    };
    notes?: string;
  };
}

export function SmartServiceSuggestion({ 
  onServiceSelect, 
  serviceType,
  className = '',
  showServiceRequestOption = false,
  showInvitationOption = true, // NEW: Default to true
  serviceRequestData
}: SmartSuggestionProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [suggestion, setSuggestion] = useState<ServiceSuggestionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreatingRequest, setIsCreatingRequest] = useState(false);
  const [isSendingInvitation, setIsSendingInvitation] = useState(false); // NEW
  const [error, setError] = useState<string>('');
  const [showExample, setShowExample] = useState(false);
  const [activeInvitation, setActiveInvitation] = useState<any>(null); // NEW
  const [invitationStatus, setInvitationStatus] = useState<'none' | 'pending' | 'accepted' | 'rejected'>('none'); // NEW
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

  // Handle smart invitation sending
  const handleSendInvitation = async (provider: ServiceProvider) => {
    if (!userLocation || !serviceRequestData) {
      setError('Location and service data are required for sending invitations');
      return;
    }

    if (!session?.user) {
      router.push('/auth/signin');
      return;
    }

    setIsSendingInvitation(true);
    setError('');

    try {
      const response = await fetch('/api/invitations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          serviceDetails: {
            ...serviceRequestData.service,
            location: {
              ...serviceRequestData.location,
              latitude: userLocation.latitude,
              longitude: userLocation.longitude
            }
          },
          userLocation,
          preferredRadius: criteria.preferredRadius,
          maxRadius: criteria.maxRadius
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send invitation');
      }

      const data = await response.json();
      setActiveInvitation(data.invitation);
      setInvitationStatus('pending');
      
      // Start polling for response
      startInvitationPolling(data.invitation.id);
      
    } catch (err: any) {
      setError(err.message || 'Failed to send invitation');
    } finally {
      setIsSendingInvitation(false);
    }
  };

  // Poll for invitation response
  const startInvitationPolling = (invitationId: string) => {
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch('/api/invitations?status=all');
        const data = await response.json();
        
        const currentInvitation = data.invitations?.find((inv: any) => inv.id === invitationId);
        
        if (currentInvitation) {
          setActiveInvitation(currentInvitation);
          
          if (currentInvitation.status === 'accepted') {
            setInvitationStatus('accepted');
            clearInterval(pollInterval);
            setTimeout(() => {
              router.push('/dashboard');
            }, 2000);
          } else if (currentInvitation.status === 'rejected' || currentInvitation.status === 'expired') {
            setInvitationStatus('rejected');
            clearInterval(pollInterval);
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 3000); // Poll every 3 seconds

    // Stop polling after 10 minutes
    setTimeout(() => {
      clearInterval(pollInterval);
      if (invitationStatus === 'pending') {
        setInvitationStatus('rejected');
      }
    }, 600000);
  };

  // Handle fallback selection
  const handleSelectFallback = async (providerId?: string) => {
    if (!activeInvitation) return;

    try {
      const response = await fetch('/api/invitations/fallback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          originalInvitationId: activeInvitation.id,
          selectedMechanicId: providerId
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send fallback invitation');
      }

      const data = await response.json();
      setActiveInvitation(data.invitation);
      setInvitationStatus('pending');
      
      // Start polling for new invitation
      startInvitationPolling(data.invitation.id);
      
    } catch (err: any) {
      setError(err.message || 'Failed to send fallback invitation');
    }
  };
  const handleCreateSmartServiceRequest = async (provider: ServiceProvider) => {
    if (!userLocation || !serviceRequestData) {
      setError('Location and service data are required');
      return;
    }

    if (!session?.user) {
      router.push('/auth/signin');
      return;
    }

    setIsCreatingRequest(true);
    setError('');

    try {
      const response = await fetch('/api/service-requests/smart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...serviceRequestData,
          location: {
            ...serviceRequestData.location,
            latitude: userLocation.latitude,
            longitude: userLocation.longitude
          },
          userLocation,
          preferredRadius: criteria.preferredRadius,
          maxRadius: criteria.maxRadius,
          autoAssign: true
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create service request');
      }

      const data = await response.json();
      
      // Show success and redirect to appropriate dashboard
      if (data.actionUrls?.adminDashboard) {
        // Redirect to admin dashboard if an admin was assigned
        setTimeout(() => {
          router.push(data.actionUrls.adminDashboard);
        }, 2000);
      } else {
        // Redirect to user dashboard to track request
        setTimeout(() => {
          router.push(data.actionUrls?.trackRequest || '/dashboard');
        }, 2000);
      }

      // Notify parent component
      if (onServiceSelect) {
        onServiceSelect(provider);
      }

    } catch (err: any) {
      setError(err.message || 'Failed to create service request');
    } finally {
      setIsCreatingRequest(false);
    }
  };

  // Handle view admin dashboard
  const handleViewAdminDashboard = (provider: ServiceProvider) => {
    // Open admin dashboard with provider context
    const adminUrl = `/admin?provider=${provider._id}&suggest=true`;
    window.open(adminUrl, '_blank');
  };

  // Handle direct contact
  const handleContactProvider = (provider: ServiceProvider) => {
    if (provider.phone) {
      window.open(`tel:${provider.phone}`, '_self');
    } else {
      setError('No phone number available for this provider');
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

      {/* Invitation Status - NEW */}
      {activeInvitation && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Card className={`border-2 ${
            invitationStatus === 'pending' ? 'bg-yellow-50 border-yellow-300' :
            invitationStatus === 'accepted' ? 'bg-green-50 border-green-300' :
            'bg-red-50 border-red-300'
          }`}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                {invitationStatus === 'pending' && <RefreshCw className="h-5 w-5 text-yellow-600 animate-spin" />}
                {invitationStatus === 'accepted' && <CheckCircle className="h-5 w-5 text-green-600" />}
                {invitationStatus === 'rejected' && <AlertCircle className="h-5 w-5 text-red-600" />}
                
                <div className="flex-1">
                  <h3 className="font-semibold">
                    {invitationStatus === 'pending' && 'Invitation Sent - Waiting for Response'}
                    {invitationStatus === 'accepted' && 'Invitation Accepted! 🎉'}
                    {invitationStatus === 'rejected' && 'Invitation Declined'}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {invitationStatus === 'pending' && `Sent to ${activeInvitation.mechanicName} (${activeInvitation.distance}km away). Response expected soon.`}
                    {invitationStatus === 'accepted' && `${activeInvitation.mechanicName} accepted your request. Redirecting to dashboard...`}
                    {invitationStatus === 'rejected' && `${activeInvitation.mechanicName} is unavailable. Select another mechanic below.`}
                  </p>
                </div>
                
                {invitationStatus === 'rejected' && activeInvitation.remainingFallbacks > 0 && (
                  <Button 
                    size="sm"
                    onClick={() => handleSelectFallback()}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    Select Next Nearest
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Success Message for Service Request */}
      {isCreatingRequest && (
        <Card className="bg-green-50 border-green-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 text-green-700">
              <RefreshCw className="h-5 w-5 animate-spin" />
              <div>
                <p className="font-medium">Creating Service Request...</p>
                <p className="text-sm">Assigning to nearest provider and redirecting...</p>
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
                  <span>🏆 Best Match - Nearest Provider</span>
                  <Badge className="bg-green-600 text-white text-xs px-2 py-1">
                    #1 Priority
                  </Badge>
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

                  <div className="flex gap-3 flex-wrap">
                    {suggestion.bestMatch.phone && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleContactProvider(suggestion.bestMatch!)}
                      >
                        <Phone className="h-4 w-4 mr-2" />
                        Call Now
                      </Button>
                    )}
                    
                    {/* Invitation Flow - NEW */}
                    {showInvitationOption && serviceRequestData && session?.user && invitationStatus === 'none' && (
                      <Button 
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={() => handleSendInvitation(suggestion.bestMatch!)}
                        disabled={isSendingInvitation}
                      >
                        {isSendingInvitation ? (
                          <>
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            Sending Invitation...
                          </>
                        ) : (
                          <>
                            <Zap className="h-4 w-4 mr-2" />
                            Send Service Invitation
                          </>
                        )}
                      </Button>
                    )}
                    
                    {showServiceRequestOption && serviceRequestData && session?.user && !showInvitationOption && (
                      <Button 
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => handleCreateSmartServiceRequest(suggestion.bestMatch!)}
                        disabled={isCreatingRequest}
                      >
                        {isCreatingRequest ? (
                          <>
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            Creating Request...
                          </>
                        ) : (
                          <>
                            <Zap className="h-4 w-4 mr-2" />
                            Request Service
                          </>
                        )}
                      </Button>
                    )}
                    
                    <Button 
                      variant="outline"
                      onClick={() => handleViewAdminDashboard(suggestion.bestMatch!)}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      View Provider Dashboard
                    </Button>
                    
                    {!showServiceRequestOption && !showInvitationOption && (
                      <Button 
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={() => onServiceSelect?.(suggestion.bestMatch!)}
                      >
                        <ArrowRight className="h-4 w-4 mr-2" />
                        Select Provider
                      </Button>
                    )}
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
                  {invitationStatus === 'rejected' ? 'Select Another Mechanic' : 'Alternative Options'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {/* Nearby alternatives */}
                  {suggestion.nearbyProviders.slice(1).map((provider, index) => (
                    <div key={provider._id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{provider.shopName || provider.name}</p>
                          <Badge variant="outline" className="text-xs px-1 py-0 text-blue-600 border-blue-300">
                            #{index + 2} Nearest
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600">
                          {formatDistance(provider.distance)} • ⭐ {provider.profile.rating?.toFixed(1) || 'N/A'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-blue-700 border-blue-300">
                          Nearby
                        </Badge>
                        
                        {/* Fallback Selection Button - NEW */}
                        {invitationStatus === 'rejected' && showInvitationOption && (
                          <Button 
                            size="sm" 
                            onClick={() => handleSelectFallback(provider._id)}
                            className="bg-blue-600 hover:bg-blue-700 text-white"
                          >
                            Select
                          </Button>
                        )}
                        
                        <Button 
                          size="sm" 
                          variant="ghost"
                          onClick={() => handleViewAdminDashboard(provider)}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  
                  {/* Extended alternatives */}
                  {suggestion.extendedProviders.slice(0, 3).map((provider, index) => {
                    const overallRank = suggestion.nearbyProviders.length + index + 1;
                    return (
                      <div key={provider._id} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{provider.shopName || provider.name}</p>
                            <Badge variant="outline" className="text-xs px-1 py-0 text-orange-600 border-orange-300">
                              #{overallRank} Nearest
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">
                            {formatDistance(provider.distance)} • ⭐ {provider.profile.rating?.toFixed(1) || 'N/A'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-orange-700 border-orange-300">
                            Extended
                          </Badge>
                          
                          {/* Fallback Selection Button - NEW */}
                          {invitationStatus === 'rejected' && showInvitationOption && (
                            <Button 
                              size="sm" 
                              onClick={() => handleSelectFallback(provider._id)}
                              className="bg-orange-600 hover:bg-orange-700 text-white"
                            >
                              Select
                            </Button>
                          )}
                          
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => handleViewAdminDashboard(provider)}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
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
              <p><strong>Available Providers (Distance Priority):</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li><strong>#1 Local Auto Care:</strong> 22.4705, 70.0695 → ~0.8km (NEAREST - TOP PRIORITY)</li>
                <li><strong>#2 Quick Fix Auto:</strong> 22.4710, 70.0690 → ~1.2km (2nd nearest within 2km)</li>
                <li><strong>#3 Road Rescue Services:</strong> 22.4740, 70.0750 → ~1.8km (3rd nearest within 2km)</li>
                <li><strong>#4 Highway Heroes:</strong> 22.4900, 70.0900 → ~3.5km (4th nearest, extended radius)</li>
              </ul>
              <p><strong>Enhanced Priority Logic:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>✅ <strong>Distance is PRIMARY factor</strong> - Nearest provider gets first priority</li>
                <li>✅ Providers within 2km radius are preferred over extended radius</li>
                <li>✅ When multiple providers exist, closest distance wins</li>
                <li>✅ Rating and response time are secondary factors for similar distances</li>
                <li>✅ Clear ranking system: #1 → #2 → #3 → #4 based on proximity</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}