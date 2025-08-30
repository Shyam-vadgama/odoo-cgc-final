'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/toast';
import { 
  Clock, 
  MapPin, 
  Phone, 
  Star, 
  CheckCircle, 
  XCircle,
  Navigation,
  AlertCircle,
  Car,
  Wrench,
  DollarSign,
  Timer
} from 'lucide-react';

interface ServiceInvitation {
  id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled';
  serviceType: string;
  description: string;
  urgency: 'low' | 'medium' | 'high' | 'emergency';
  distance: number;
  mechanicRank: number;
  timeline: {
    sentAt: Date;
    expiresAt: Date;
    respondedAt?: Date;
    acceptedAt?: Date;
    rejectedAt?: Date;
  };
  user: {
    _id: string;
    name: string;
    email: string;
    phone?: string;
  };
  mechanic: {
    _id: string;
    name: string;
    email: string;
    shopName?: string;
    phone?: string;
    location?: {
      latitude: number;
      longitude: number;
      address?: string;
    };
    profile?: {
      rating?: number;
      responseTime?: number;
    };
  };
  response?: {
    message?: string;
    estimatedArrival?: number;
    estimatedCost?: number;
    respondedAt: Date;
  };
  serviceDetails: {
    location: {
      latitude: number;
      longitude: number;
      address: string;
      landmark?: string;
    };
  };
  vehicleDetails?: {
    make: string;
    model: string;
    year: number;
    color: string;
    licensePlate: string;
  };
}

interface MechanicInvitationsProps {
  mechanicId: string;
}

export function MechanicInvitations({ mechanicId }: MechanicInvitationsProps) {
  const [invitations, setInvitations] = useState<ServiceInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [responseData, setResponseData] = useState({
    estimatedArrival: 30,
    estimatedCost: 0,
    message: ''
  });

  useEffect(() => {
    fetchInvitations();
  }, [mechanicId]);

  const fetchInvitations = async () => {
    try {
      const response = await fetch('/api/invitations?status=pending');
      if (response.ok) {
        const data = await response.json();
        setInvitations(data.invitations || []);
      }
    } catch (error) {
      console.error('Error fetching invitations:', error);
      toast.error('Error', 'Failed to fetch invitations');
    } finally {
      setLoading(false);
    }
  };

  const handleRespond = async (invitationId: string, action: 'accept' | 'reject') => {
    setRespondingTo(invitationId);
    
    try {
      const response = await fetch(`/api/invitations/${invitationId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          response: action === 'accept' ? responseData : { message: responseData.message }
        })
      });

      if (response.ok) {
        const data = await response.json();
        
        if (action === 'accept') {
          toast.success('Invitation Accepted', 'Service request created successfully');
        } else {
          toast.success('Invitation Declined', 'User will be notified');
        }
        
        // Refresh invitations
        fetchInvitations();
      } else {
        throw new Error('Failed to respond to invitation');
      }
    } catch (error) {
      console.error('Error responding to invitation:', error);
      toast.error('Error', 'Failed to respond to invitation');
    } finally {
      setRespondingTo(null);
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'emergency': return 'bg-red-100 text-red-800 border-red-200';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getUrgencyIcon = (urgency: string) => {
    switch (urgency) {
      case 'emergency': return AlertCircle;
      case 'high': return AlertCircle;
      case 'medium': return Clock;
      case 'low': return Clock;
      default: return Clock;
    }
  };

  const formatTimeRemaining = (expiresAt: Date) => {
    const now = new Date();
    const expires = new Date(expiresAt);
    const diff = expires.getTime() - now.getTime();
    
    if (diff <= 0) return 'Expired';
    
    const minutes = Math.floor(diff / (1000 * 60));
    if (minutes < 60) return `${minutes}m remaining`;
    
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m remaining`;
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-2 text-gray-600">Loading invitations...</p>
      </div>
    );
  }

  if (invitations.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <Clock className="h-12 w-12 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-gray-600 mb-2">No Pending Invitations</h3>
          <p className="text-gray-500">You're all caught up! Check back later for new service requests.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-800">Service Invitations</h2>
        <Badge className="bg-blue-100 text-blue-800">
          {invitations.length} pending
        </Badge>
      </div>

      {invitations.map((invitation, index) => {
        const UrgencyIcon = getUrgencyIcon(invitation.urgency);
        const timeRemaining = formatTimeRemaining(invitation.timeline.expiresAt);
        const isExpired = new Date() > invitation.timeline.expiresAt;
        
        return (
          <motion.div
            key={invitation.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className={`border-l-4 ${
              invitation.urgency === 'emergency' ? 'border-l-red-500' :
              invitation.urgency === 'high' ? 'border-l-orange-500' :
              invitation.urgency === 'medium' ? 'border-l-yellow-500' :
              'border-l-green-500'
            }`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <CardTitle className="text-lg">{invitation.serviceType} Service</CardTitle>
                      <Badge className={getUrgencyColor(invitation.urgency)}>
                        <UrgencyIcon className="h-3 w-3 mr-1" />
                        {invitation.urgency.toUpperCase()}
                      </Badge>
                      {isExpired && (
                        <Badge className="bg-red-100 text-red-800 border-red-200">
                          EXPIRED
                        </Badge>
                      )}
                    </div>
                    
                    <p className="text-gray-600 mb-2">{invitation.description}</p>
                    
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        <span>{invitation.distance.toFixed(1)} km away</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Timer className="h-4 w-4" />
                        <span className={isExpired ? 'text-red-600 font-medium' : ''}>
                          {timeRemaining}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4" />
                        <span>Rank #{invitation.mechanicRank}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                {/* Customer Information */}
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <h4 className="font-semibold text-gray-800 mb-2">Customer Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-600">Name</p>
                      <p className="font-medium">{invitation.user.name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Phone</p>
                      <p className="font-medium">{invitation.user.phone || 'Not provided'}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-sm text-gray-600">Location</p>
                      <p className="font-medium">{invitation.serviceDetails.location.address}</p>
                      {invitation.serviceDetails.location.landmark && (
                        <p className="text-sm text-gray-500">Near: {invitation.serviceDetails.location.landmark}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Vehicle Information */}
                {invitation.vehicleDetails && (
                  <div className="bg-blue-50 rounded-lg p-4 mb-4">
                    <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                      <Car className="h-4 w-4" />
                      Vehicle Details
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Make/Model</p>
                        <p className="font-medium">{invitation.vehicleDetails.make} {invitation.vehicleDetails.model}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Year</p>
                        <p className="font-medium">{invitation.vehicleDetails.year}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Color</p>
                        <p className="font-medium">{invitation.vehicleDetails.color}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">License</p>
                        <p className="font-medium">{invitation.vehicleDetails.licensePlate}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Response Form */}
                {!isExpired && invitation.status === 'pending' && (
                  <div className="bg-yellow-50 rounded-lg p-4 mb-4">
                    <h4 className="font-semibold text-gray-800 mb-3">Respond to Request</h4>
                    
                    {respondingTo === invitation.id ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Estimated Arrival (minutes)
                            </label>
                            <input
                              type="number"
                              min="5"
                              max="120"
                              value={responseData.estimatedArrival}
                              onChange={(e) => setResponseData(prev => ({ 
                                ...prev, 
                                estimatedArrival: parseInt(e.target.value) || 0 
                              }))}
                              className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Estimated Cost ($)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={responseData.estimatedCost}
                              onChange={(e) => setResponseData(prev => ({ 
                                ...prev, 
                                estimatedCost: parseFloat(e.target.value) || 0 
                              }))}
                              className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Message (optional)
                          </label>
                          <textarea
                            value={responseData.message}
                            onChange={(e) => setResponseData(prev => ({ 
                              ...prev, 
                              message: e.target.value 
                            }))}
                            className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 h-20"
                            placeholder="Any additional information for the customer..."
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button
                          onClick={() => setRespondingTo(invitation.id)}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Accept Request
                        </Button>
                        <Button
                          onClick={() => setRespondingTo(invitation.id)}
                          variant="outline"
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Decline Request
                        </Button>
                      </div>
                    )}

                    {respondingTo === invitation.id && (
                      <div className="flex gap-2 mt-3">
                        <Button
                          onClick={() => handleRespond(invitation.id, 'accept')}
                          disabled={responseData.estimatedArrival <= 0}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Confirm Acceptance
                        </Button>
                        <Button
                          onClick={() => handleRespond(invitation.id, 'reject')}
                          variant="outline"
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Confirm Decline
                        </Button>
                        <Button
                          onClick={() => setRespondingTo(null)}
                          variant="outline"
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      if (invitation.serviceDetails.location.latitude && invitation.serviceDetails.location.longitude) {
                        const url = `https://www.google.com/maps/dir/?api=1&destination=${invitation.serviceDetails.location.latitude},${invitation.serviceDetails.location.longitude}`;
                        window.open(url, '_blank');
                      }
                    }}
                    variant="outline"
                    className="flex-1"
                  >
                    <Navigation className="h-4 w-4 mr-2" />
                    Get Directions
                  </Button>
                  
                  {invitation.user.phone && (
                    <Button
                      onClick={() => window.open(`tel:${invitation.user.phone}`, '_self')}
                      variant="outline"
                      className="flex-1"
                    >
                      <Phone className="h-4 w-4 mr-2" />
                      Call Customer
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
