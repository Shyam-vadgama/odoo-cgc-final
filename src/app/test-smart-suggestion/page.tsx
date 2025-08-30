'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SmartServiceSuggestion } from '@/components/features/SmartServiceSuggestion';
import { ServiceProvider } from '@/lib/location-utils';
import { useRouter } from 'next/navigation';
import { 
  Zap, 
  MapPin, 
  Target, 
  Brain,
  ArrowLeft,
  Code,
  CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function SmartSuggestionTestPage() {
  const router = useRouter();

  const handleServiceSelect = (provider: ServiceProvider) => {
    console.log('Selected service provider:', provider);
    // Navigate to service request page with selected provider
    router.push(`/request-service?providerId=${provider._id}`);
  };

  return (
    <div className=\"min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-orange-50 p-4 md:p-6\">
      <div className=\"max-w-6xl mx-auto\">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className=\"mb-8\"
        >
          <div className=\"flex items-center gap-4 mb-6\">
            <Link href=\"/dashboard\">
              <Button variant=\"outline\" size=\"sm\">
                <ArrowLeft className=\"h-4 w-4 mr-2\" />
                Back to Dashboard
              </Button>
            </Link>
          </div>
          
          <div className=\"text-center mb-8\">
            <h1 className=\"text-3xl md:text-4xl font-bold text-gray-800 mb-4 flex items-center justify-center gap-3\">
              <Brain className=\"h-8 w-8 text-purple-600\" />
              Smart Service Suggestion System
            </h1>
            <p className=\"text-lg text-gray-600 max-w-3xl mx-auto\">
              Advanced location-based service provider matching using intelligent algorithms 
              that consider distance, rating, response time, and reliability.
            </p>
          </div>
        </motion.div>

        {/* Features Overview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className=\"grid md:grid-cols-3 gap-6 mb-8\"
        >
          <Card className=\"bg-white/80 backdrop-blur-sm\">
            <CardHeader>
              <CardTitle className=\"flex items-center gap-2 text-blue-700\">
                <Target className=\"h-5 w-5\" />
                Smart Radius Logic
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className=\"space-y-2 text-sm text-gray-600\">
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Prioritizes services within 2km radius
                </li>
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Falls back to extended radius if needed
                </li>
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Handles no-service scenarios gracefully
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className=\"bg-white/80 backdrop-blur-sm\">
            <CardHeader>
              <CardTitle className=\"flex items-center gap-2 text-purple-700\">
                <Brain className=\"h-5 w-5\" />
                Multi-Factor Scoring
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className=\"space-y-2 text-sm text-gray-600\">
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Distance (40% weight)
                </li>
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Service rating (30% weight)
                </li>
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Response time & reliability
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className=\"bg-white/80 backdrop-blur-sm\">
            <CardHeader>
              <CardTitle className=\"flex items-center gap-2 text-green-700\">
                <MapPin className=\"h-5 w-5\" />
                Real-World Testing
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className=\"space-y-2 text-sm text-gray-600\">
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Uses your actual GPS location
                </li>
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Demo mode with example data
                </li>
                <li className=\"flex items-center gap-2\">
                  <CheckCircle className=\"h-4 w-4 text-green-500\" />
                  Haversine distance calculation
                </li>
              </ul>
            </CardContent>
          </Card>
        </motion.div>

        {/* Algorithm Explanation */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className=\"mb-8\"
        >
          <Card className=\"bg-gradient-to-r from-indigo-50 to-blue-50 border-indigo-200\">
            <CardHeader>
              <CardTitle className=\"flex items-center gap-2 text-indigo-800\">
                <Code className=\"h-5 w-5\" />
                How the Algorithm Works
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className=\"grid md:grid-cols-2 gap-6 text-sm\">
                <div>
                  <h4 className=\"font-semibold text-indigo-700 mb-3\">Step 1: Distance Calculation</h4>
                  <ul className=\"space-y-1 text-indigo-600\">
                    <li>• Uses Haversine formula for accurate Earth-surface distance</li>
                    <li>• Calculates distance from user to each service provider</li>
                    <li>• Filters providers within maximum radius (10km default)</li>
                  </ul>
                </div>
                
                <div>
                  <h4 className=\"font-semibold text-indigo-700 mb-3\">Step 2: Radius Priority</h4>
                  <ul className=\"space-y-1 text-indigo-600\">
                    <li>• <strong>Case 1:</strong> Providers within 2km get priority</li>
                    <li>• <strong>Case 2:</strong> If none within 2km, extend search</li>
                    <li>• <strong>Case 3:</strong> No providers found - show fallback message</li>
                  </ul>
                </div>
                
                <div>
                  <h4 className=\"font-semibold text-indigo-700 mb-3\">Step 3: Multi-Factor Scoring</h4>
                  <ul className=\"space-y-1 text-indigo-600\">
                    <li>• Distance score (40%): Closer = better</li>
                    <li>• Rating score (30%): Higher rating = better</li>
                    <li>• Response time (20%): Faster = better</li>
                    <li>• Reliability (10%): More reliable = better</li>
                  </ul>
                </div>
                
                <div>
                  <h4 className=\"font-semibold text-indigo-700 mb-3\">Step 4: Best Match Selection</h4>
                  <ul className=\"space-y-1 text-indigo-600\">
                    <li>• Calculate weighted score for each provider</li>
                    <li>• Select highest scoring provider as best match</li>
                    <li>• Return alternatives sorted by score</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Example Scenario */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className=\"mb-8\"
        >
          <Card className=\"bg-gradient-to-r from-green-50 to-emerald-50 border-green-200\">
            <CardHeader>
              <CardTitle className=\"text-green-800\">📍 Example Scenario (Rajkot, Gujarat)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className=\"space-y-4 text-sm\">
                <div>
                  <p className=\"font-semibold text-green-700 mb-2\">User Location: 22.4700, 70.0700</p>
                </div>
                
                <div className=\"grid md:grid-cols-3 gap-4\">
                  <div className=\"bg-white p-4 rounded-lg border border-green-200\">
                    <h4 className=\"font-semibold text-green-800 mb-2\">🏪 Quick Fix Auto</h4>
                    <p className=\"text-green-600\">📍 22.4710, 70.0690</p>
                    <p className=\"text-green-600\">📏 ~1.2km away</p>
                    <p className=\"text-green-600\">⭐ 4.5 rating</p>
                    <p className=\"text-green-600\">⚡ 15min response</p>
                  </div>
                  
                  <div className=\"bg-white p-4 rounded-lg border border-green-200\">
                    <h4 className=\"font-semibold text-green-800 mb-2\">🏪 Road Rescue Services</h4>
                    <p className=\"text-green-600\">📍 22.4740, 70.0750</p>
                    <p className=\"text-green-600\">📏 ~1.8km away</p>
                    <p className=\"text-green-600\">⭐ 4.2 rating</p>
                    <p className=\"text-green-600\">⚡ 20min response</p>
                  </div>
                  
                  <div className=\"bg-white p-4 rounded-lg border border-green-200\">
                    <h4 className=\"font-semibold text-green-800 mb-2\">🏪 Highway Heroes</h4>
                    <p className=\"text-green-600\">📍 22.4900, 70.0900</p>
                    <p className=\"text-green-600\">📏 ~3.5km away</p>
                    <p className=\"text-green-600\">⭐ 4.8 rating</p>
                    <p className=\"text-green-600\">⚡ 25min response</p>
                  </div>
                </div>
                
                <div className=\"bg-white p-4 rounded-lg border border-green-200\">
                  <p className=\"font-semibold text-green-800 mb-2\">🎯 Expected Result:</p>
                  <p className=\"text-green-600\">
                    <strong>Quick Fix Auto</strong> should be selected as the best match because:
                  </p>
                  <ul className=\"list-disc list-inside text-green-600 mt-2 space-y-1\">
                    <li>It's the closest (1.2km) within the preferred 2km radius</li>
                    <li>Has good rating (4.5/5) and fastest response time (15min)</li>
                    <li>Highway Heroes is ignored initially despite higher rating due to being beyond 2km</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Smart Suggestion Component */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <SmartServiceSuggestion
            onServiceSelect={handleServiceSelect}
            className=\"bg-white/80 backdrop-blur-sm rounded-xl p-6 shadow-lg\"
          />
        </motion.div>
      </div>
    </div>
  );
}