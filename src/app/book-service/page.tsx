'use client';

import { ServiceBookingForm } from '@/components/forms/ServiceBookingForm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function BookServicePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="container mx-auto py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-4">Book a Service</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Get roadside assistance from verified mechanics near you. Fill out the form below to find and connect with available mechanics in your area.
          </p>
        </div>

        {/* Booking Form */}
        <ServiceBookingForm />
        
        {/* Help Section */}
        <Card className="mt-8 max-w-4xl mx-auto">
          <CardHeader>
            <CardTitle className="text-center">How It Works</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center">
              <div className="space-y-2">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                  <span className="text-xl font-bold text-blue-600">1</span>
                </div>
                <h3 className="font-semibold">Vehicle Info</h3>
                <p className="text-sm text-gray-600">Enter your vehicle details and problem description</p>
              </div>
              <div className="space-y-2">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                  <span className="text-xl font-bold text-blue-600">2</span>
                </div>
                <h3 className="font-semibold">Location</h3>
                <p className="text-sm text-gray-600">Share your location to find nearby mechanics</p>
              </div>
              <div className="space-y-2">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                  <span className="text-xl font-bold text-blue-600">3</span>
                </div>
                <h3 className="font-semibold">Select Mechanic</h3>
                <p className="text-sm text-gray-600">Choose from available mechanics ranked by distance</p>
              </div>
              <div className="space-y-2">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                  <span className="text-xl font-bold text-blue-600">4</span>
                </div>
                <h3 className="font-semibold">Get Help</h3>
                <p className="text-sm text-gray-600">Mechanic accepts and comes to assist you</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}