import { useEffect, useState } from 'react';

import { TrackingMetrics } from '../apiUtils/database/DatabaseInterface';
import Layout from '../components/Layout';
import ProtectedRoute from '../components/ProtectedRoute';
import { AllTrackingResponse } from './api/tracking/all';

export default function Dashboard() {
  const [totalDownloaded, setTotalDownloaded] = useState(0);
  const [iosDownloads, setIosDownloads] = useState(0);
  const [androidDownloads, setAndroidDownloads] = useState(0);
  const [totalReleases, setTotalReleases] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = async () => {
    try {
      const response = await fetch('/api/tracking/all');
      const data = (await response.json()) as AllTrackingResponse;

      setTotalDownloaded(data.trackings.reduce((acc, curr) => acc + curr.count, 0));

      const iosData = data.trackings.filter((metric: TrackingMetrics) => metric.platform === 'ios');
      const androidData = data.trackings.filter(
        (metric: TrackingMetrics) => metric.platform === 'android'
      );

      setIosDownloads(iosData.reduce((acc, curr) => acc + curr.count, 0));
      setAndroidDownloads(androidData.reduce((acc, curr) => acc + curr.count, 0));
      setTotalReleases(data.totalReleases);
    } catch (error) {
      console.error('Failed to fetch tracking data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const stats = [
    { label: 'Total Releases', value: totalReleases },
    { label: 'Total Downloads', value: totalDownloaded },
    { label: 'iOS Downloads', value: iosDownloads },
    { label: 'Android Downloads', value: androidDownloads },
  ];

  return (
    <ProtectedRoute>
      <Layout>
        {isLoading ? (
          <p>Loading...</p>
        ) : (
          <div className="stats">
            {stats.map((stat) => (
              <div className="card" key={stat.label}>
                <h2>{stat.label}</h2>
                <p>{stat.value}</p>
              </div>
            ))}
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
