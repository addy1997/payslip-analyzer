import React, { useEffect, useState } from 'react';
import { 
  Box, 
  Typography, 
  Paper, 
  Grid, 
  useTheme,
  useMediaQuery,
  CircularProgress,
  Alert,
  Divider,
  Button
} from '@mui/material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import InfoIcon from '@mui/icons-material/Info';
import CodeIcon from '@mui/icons-material/Code';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

const EarningsVisualization = (props) => { 
  // Destructure with defaults to prevent undefined errors
  const { 
    earningsData = [], 
    timeSeriesData = [],
    rawData = null 
  } = props || {};
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [showDebug, setShowDebug] = useState(false);
  const [debugInfo, setDebugInfo] = useState('');

  // Debug: Log the incoming props
  useEffect(() => {
    console.log('EarningsVisualization - Props:', {
      earningsData: earningsData,
      timeSeriesData: timeSeriesData,
      rawDataKeys: rawData ? Object.keys(rawData) : 'No raw data'
    });
    
    // Store debug info
    const debugInfo = {
      props: {
        earningsData: {
          type: Array.isArray(earningsData) ? 'array' : typeof earningsData,
          length: Array.isArray(earningsData) ? earningsData.length : 'N/A',
          sample: Array.isArray(earningsData) && earningsData.length > 0 ? earningsData[0] : 'No data'
        },
        timeSeriesData: {
          type: Array.isArray(timeSeriesData) ? 'array' : typeof timeSeriesData,
          length: Array.isArray(timeSeriesData) ? timeSeriesData.length : 'N/A',
          sample: Array.isArray(timeSeriesData) && timeSeriesData.length > 0 ? timeSeriesData[0] : 'No data'
        },
        rawData: {
          type: rawData ? typeof rawData : 'null/undefined',
          keys: rawData ? Object.keys(rawData) : []
        }
      },
      timestamp: new Date().toISOString()
    };
    
    console.log('Debug Info:', debugInfo);
    setDebugInfo(JSON.stringify(debugInfo, null, 2));
  }, [earningsData, timeSeriesData, rawData]);

  // Prepare data for the earnings breakdown chart
  const prepareEarningsBreakdown = () => {
    try {
      console.log('Preparing earnings breakdown with data:', earningsData);
      
      // Handle null/undefined cases
      if (!earningsData) {
        console.warn('earningsData is null or undefined');
        return [];
      }
      
      // Handle non-array data
      if (!Array.isArray(earningsData)) {
        console.warn('earningsData is not an array, attempting to convert:', earningsData);
        
        // If it's an object, try to convert it to an array of its values
        if (earningsData && typeof earningsData === 'object') {
          const asArray = Object.values(earningsData);
          if (Array.isArray(asArray)) {
            console.log('Converted object to array:', asArray);
            return processEarningsArray(asArray);
          }
        }
        
        // If we can't convert it, return empty array
        return [];
      }
      
      // Handle empty array
      if (earningsData.length === 0) {
        console.warn('earningsData is an empty array');
        return [];
      }
      
      return processEarningsArray(earningsData);
      
    } catch (error) {
      console.error('Error in prepareEarningsBreakdown:', error);
      return [];
    }
  };
  
  // Helper function to process the earnings array
  const processEarningsArray = (dataArray) => {
    return dataArray
      .map((item, index) => {
        try {
          // Skip null/undefined items
          if (item === null || item === undefined) {
            console.warn(`Skipping null/undefined item at index ${index}`);
            return null;
          }
          
          // Handle different data structures
          let amount = 0;
          let name = '';
          let type = 'regular';
          
          // Case 1: Object with amount/value properties
          if (typeof item === 'object') {
            amount = parseFloat(item.amount ?? item.value ?? item.amount_paid ?? 0);
            name = item.name || item.description || item.payment_type || `Earning ${index + 1}`;
            type = item.type || item.payment_type || 'regular';
          } 
          // Case 2: Array with [name, amount] structure
          else if (Array.isArray(item) && item.length >= 2) {
            name = String(item[0] || `Earning ${index + 1}`);
            amount = parseFloat(item[1]) || 0;
          }
          // Case 3: Simple value (number or string)
          else if (typeof item === 'number' || (typeof item === 'string' && !isNaN(parseFloat(item)))) {
            amount = Math.abs(parseFloat(item));
            name = `Earning ${index + 1}`;
          }
          
          // Validate the amount
          if (isNaN(amount)) {
            console.warn(`Invalid amount for item at index ${index}:`, item);
            return null;
          }
          
          // Create the data point
          return {
            id: `earn-${index}`,
            name: name,
            amount: Math.abs(amount), // Ensure positive value
            type: type,
            originalItem: item // Keep original for debugging
          };
          
        } catch (error) {
          console.error(`Error processing item at index ${index}:`, item, error);
          return null;
        }
      })
      .filter(Boolean) // Remove any null entries
      .filter(item => item.amount > 0); // Only include positive amounts
  };

  // Prepare data for the time series chart
  const prepareTimeSeriesData = () => {
    try {
      console.log('Preparing time series data with:', timeSeriesData);
      
      // Handle null/undefined cases
      if (!timeSeriesData) {
        console.warn('timeSeriesData is null or undefined');
        return [];
      }
      
      // Handle non-array data
      if (!Array.isArray(timeSeriesData)) {
        console.warn('timeSeriesData is not an array, attempting to convert:', timeSeriesData);
        
        // If it's an object, try to convert it to an array of its values
        if (timeSeriesData && typeof timeSeriesData === 'object') {
          const asArray = Object.values(timeSeriesData);
          if (Array.isArray(asArray)) {
            console.log('Converted time series object to array:', asArray);
            return processTimeSeriesArray(asArray);
          }
        }
        
        // If we can't convert it, return empty array
        return [];
      }
      
      // Handle empty array
      if (timeSeriesData.length === 0) {
        console.warn('timeSeriesData is an empty array');
        return [];
      }
      
      return processTimeSeriesArray(timeSeriesData);
      
    } catch (error) {
      console.error('Error in prepareTimeSeriesData:', error);
      return [];
    }
  };
  
  // Helper function to process the time series array
  const processTimeSeriesArray = (dataArray) => {
    return dataArray
      .map((entry, index) => {
        try {
          // Skip null/undefined entries
          if (entry === null || entry === undefined) {
            console.warn(`Skipping null/undefined time series entry at index ${index}`);
            return null;
          }
          
          // Initialize with default values
          let date = '';
          let gross = 0;
          let net = 0;
          let tax = 0;
          
          // Handle different data structures
          if (typeof entry === 'object') {
            // Case 1: Object with named properties
            date = entry.date || entry.name || entry.payment_date || `Period ${index + 1}`;
            
            // Try different possible property names for each value
            gross = Math.abs(parseFloat(
              entry.gross || 
              entry.grossPay || 
              entry.gross_pay || 
              entry.amount || 
              entry.total || 
              0
            ));
            
            net = Math.abs(parseFloat(
              entry.net || 
              entry.netPay || 
              entry.net_pay || 
              entry.netAmount || 
              entry.net_amount || 
              (gross > 0 ? gross - (entry.tax || 0) : 0) // Calculate net if not provided
            ));
            
            tax = Math.abs(parseFloat(
              entry.tax || 
              entry.taxAmount || 
              entry.tax_amount || 
              (gross > 0 ? gross - net : 0) // Calculate tax if not provided
            ));
            
          } else if (Array.isArray(entry)) {
            // Case 2: Array with [date, gross, net, tax] structure
            date = String(entry[0] || `Period ${index + 1}`);
            gross = Math.abs(parseFloat(entry[1] || 0));
            net = entry.length > 2 ? Math.abs(parseFloat(entry[2] || 0)) : gross * 0.8; // Estimate if not provided
            tax = entry.length > 3 ? Math.abs(parseFloat(entry[3] || 0)) : gross - net; // Calculate if not provided
          }
          
          // Validate the values
          if (isNaN(gross) || isNaN(net) || isNaN(tax)) {
            console.warn(`Invalid number in time series entry at index ${index}:`, entry);
            return null;
          }
          
          // Ensure we have valid date
          if (!date || typeof date !== 'string') {
            date = `Period ${index + 1}`;
          }
          
          // Create the data point
          return {
            id: `ts-${index}`,
            date: date,
            gross: gross,
            net: net,
            tax: tax,
            originalEntry: entry // Keep original for debugging
          };
          
        } catch (error) {
          console.error(`Error processing time series entry at index ${index}:`, entry, error);
          return null;
        }
      })
      .filter(Boolean) // Remove any null entries
      .filter(entry => entry.gross > 0 || entry.net > 0); // Only include entries with valid amounts
  };

  const chartData = prepareEarningsBreakdown();
  const timeData = prepareTimeSeriesData();
  const totalEarnings = chartData.reduce((sum, item) => sum + item.amount, 0);

  // Show loading state if no data is available
  if (chartData.length === 0) {
    return (
      <Box p={4} textAlign="center">
        <Alert severity="warning" sx={{ mb: 2 }}>
          No chart data available. This could be due to:
          <ul style={{ textAlign: 'left', margin: '8px 0 0 20px' }}>
            <li>No earnings data found in the payslip</li>
            <li>Invalid data format</li>
            <li>All amounts are zero or negative</li>
          </ul>
        </Alert>
        <Typography variant="body2" color="textSecondary" sx={{ mt: 2, mb: 2 }}>
          Debug Information:
        </Typography>
        <Paper sx={{ p: 2, textAlign: 'left', maxHeight: '300px', overflow: 'auto' }}>
          <pre style={{ fontSize: '0.8rem', margin: 0 }}>
            {JSON.stringify({
              earningsData: Array.isArray(earningsData) ? 
                `Array with ${earningsData.length} items` : 
                `Type: ${typeof earningsData}`,
              timeSeriesData: Array.isArray(timeSeriesData) ? 
                `Array with ${timeSeriesData.length} items` : 
                `Type: ${typeof timeSeriesData}`,
              hasRawData: !!rawData,
              rawDataKeys: rawData ? Object.keys(rawData) : 'No raw data',
              error: 'No valid chart data could be generated',
              earningsDataSample: Array.isArray(earningsData) && earningsData.length > 0 ? 
                earningsData[0] : 'No sample available'
            }, null, 2)}
          </pre>
        </Paper>
        <Button 
          variant="outlined" 
          onClick={() => setShowDebug(!showDebug)}
          startIcon={<CodeIcon />}
          sx={{ mt: 2 }}
        >
          {showDebug ? 'Hide' : 'Show'} Raw Data
        </Button>
        <Typography variant="body1" mt={2}>
          Loading earnings data...
        </Typography>
        <Alert severity="info" sx={{ mt: 2, textAlign: 'left' }}>
          <div>If this takes too long, please check:</div>
          <ul>
            <li>Does your payslip contain earnings data?</li>
            <li>Is the backend API running? (check console for errors)</li>
            <li>Check browser's developer tools (F12) for network errors</li>
          </ul>
        </Alert>
        <Box mt={2} p={2} bgcolor="grey.100" borderRadius={1}>
          <Typography variant="caption" component="div">
            <strong>Debug Info:</strong>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.75rem' }}>
              {JSON.stringify({
                hasEarningsData: earningsData?.length > 0,
                hasTimeSeriesData: timeSeriesData?.length > 0,
                sampleEarning: earningsData?.[0],
                sampleTimeData: timeSeriesData?.[0]
              }, null, 2)}
            </pre>
          </Typography>
        </Box>
      </Box>
    );
  }

  // Check if we have any data to display
  const hasData = (earningsData && earningsData.length > 0) || (timeSeriesData && timeSeriesData.length > 0);

  // If no data is available, show a helpful message
  if (!hasData) {
    return (
      <Box p={4} textAlign="center">
        <Box display="flex" justifyContent="center" mb={2}>
          <InfoIcon color="action" fontSize="large" />
        </Box>
        <Typography variant="h6" gutterBottom>
          No visualization data available
        </Typography>
        <Typography variant="body2" color="textSecondary" paragraph>
          The payslip was processed, but no earnings or time series data was found.
        </Typography>
        
        <Button 
          variant="outlined" 
          startIcon={<CodeIcon />}
          onClick={() => setShowDebug(!showDebug)}
          size="small"
          sx={{ mt: 2 }}
        >
          {showDebug ? 'Hide' : 'Show'} Debug Information
        </Button>
        
        {showDebug && (
          <Box 
            component="pre" 
            sx={{ 
              mt: 2, 
              p: 2, 
              bgcolor: 'grey.100', 
              borderRadius: 1,
              textAlign: 'left',
              fontSize: '0.75rem',
              maxHeight: '300px',
              overflow: 'auto'
            }}
          >
            <strong>Debug Information:</strong>
            <pre>{debugInfo}</pre>
            <Divider sx={{ my: 1 }} />
            <strong>Raw Earnings Data:</strong>
            <pre>{JSON.stringify(earningsData, null, 2)}</pre>
            <Divider sx={{ my: 1 }} />
            <strong>Raw Time Series Data:</strong>
            <pre>{JSON.stringify(timeSeriesData, null, 2)}</pre>
            {rawData && (
              <>
                <Divider sx={{ my: 1 }} />
                <strong>Raw API Response:</strong>
                <pre>{JSON.stringify(rawData, null, 2)}</pre>
              </>
            )}
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ mt: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5">Earnings Overview</Typography>
        <Button 
          variant="outlined" 
          size="small" 
          startIcon={<CodeIcon />}
          onClick={() => setShowDebug(!showDebug)}
        >
          {showDebug ? 'Hide' : 'Show'} Debug
        </Button>
      </Box>
      
      {showDebug && (
        <Box 
          component="pre" 
          sx={{ 
            mb: 3, 
            p: 2, 
            bgcolor: 'grey.100', 
            borderRadius: 1,
            fontSize: '0.75rem',
            maxHeight: '200px',
            overflow: 'auto'
          }}
        >
          <strong>Debug Information:</strong>
          <pre>{debugInfo}</pre>
        </Box>
      )}
      
      <Grid container spacing={3}>
        {/* Earnings Breakdown Bar Chart */}
        {chartData.length > 0 && (
          <Grid item xs={12} md={7}>
            <Paper elevation={2} sx={{ p: 2, height: 400 }}>
              <Typography variant="subtitle1" gutterBottom>
                Earnings Breakdown
              </Typography>
              <ResponsiveContainer width="100%" height="90%">
                <BarChart
                  data={chartData}
                  margin={{
                    top: 20,
                    right: 30,
                    left: 20,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip 
                    formatter={(value) => [`$${value.toFixed(2)}`, 'Amount']}
                  />
                  <Legend />
                  <Bar dataKey="amount" name="Amount ($)" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>
        )}

        {/* Pie Chart for Earnings Distribution */}
        <Grid item xs={12} md={5}>
          <Paper elevation={2} sx={{ p: 2, height: 400 }}>
            <Typography variant="subtitle1" gutterBottom>
              Earnings Distribution
            </Typography>
            <ResponsiveContainer width="100%" height="90%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  outerRadius={isMobile ? 80 : 100}
                  fill="#8884d8"
                  dataKey="amount"
                  nameKey="name"
                  label={({ name, percent }) => 
                    `${name}: ${(percent * 100).toFixed(0)}%`
                  }
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value) => [`$${parseFloat(value).toFixed(2)}`, 'Amount']}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Time Series Chart */}
        {timeData.length > 1 && (
          <Grid item xs={12}>
            <Paper elevation={2} sx={{ p: 2, height: 400 }}>
              <Typography variant="subtitle1" gutterBottom>
                Earnings Over Time
              </Typography>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart
                  data={timeData}
                  margin={{
                    top: 5,
                    right: 30,
                    left: 20,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip 
                    formatter={(value) => [`$${parseFloat(value).toFixed(2)}`, 'Amount']}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="gross" 
                    name="Gross Pay" 
                    stroke="#8884d8" 
                    activeDot={{ r: 8 }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="net" 
                    name="Net Pay" 
                    stroke="#82ca9d" 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="tax" 
                    name="Taxes & Deductions" 
                    stroke="#ff8042" 
                  />
                </LineChart>
              </ResponsiveContainer>
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default EarningsVisualization;
