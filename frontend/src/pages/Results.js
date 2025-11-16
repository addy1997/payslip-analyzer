import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Box, 
  Typography, 
  Paper, 
  Grid, 
  Card, 
  CardContent,
  Button,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Chip,
  Alert,
  CircularProgress,
  AppBar,
  Toolbar,
  IconButton,
  Tooltip,
  useScrollTrigger,
  Fab,
  Zoom,
  Tabs,
  Tab,
  Container,
  Switch,
  FormControlLabel
} from '@mui/material';
import {
  AttachMoney as AttachMoneyIcon,
  AccountBalance as AccountBalanceIcon,
  Receipt as ReceiptIcon,
  Event as EventIcon,
  Badge as BadgeIcon,
  CreditCard as CreditCardIcon,
  TrendingUp as TrendingUpIcon,
  Description as DescriptionIcon,
  FileDownload as FileDownloadIcon,
  ArrowBack as ArrowBackIcon,
  SaveAlt as SaveAltIcon,
  PictureAsPdf as PictureAsPdfIcon,
  TableChart as TableChartIcon,
  MenuBook as MenuBookIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { usePayslip } from '../context/PayslipContext';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

// Scroll to top button component
function ScrollTop({ children }) {
  const trigger = useScrollTrigger({
    disableHysteresis: true,
    threshold: 100,
  });

  const handleClick = (event) => {
    const anchor = (event.target.ownerDocument || document).querySelector('#back-to-top-anchor');
    if (anchor) {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <Zoom in={trigger}>
      <Box
        onClick={handleClick}
        role="presentation"
        sx={{ position: 'fixed', bottom: 32, right: 32 }}
      >
        {children}
      </Box>
    </Zoom>
  );
}

const sectionsOrder = [
  { id: 'employee-details', label: 'Employee Details' },
  { id: 'payment-details', label: 'Payment Details' },
  { id: 'payment-summary', label: 'Payment Summary' },
  { id: 'earnings', label: 'Earnings' },
  { id: 'deductions', label: 'Deductions' },
  { id: 'ytd', label: 'Cumulative (YTD)' },
];

const Results = () => {
  const { 
    payslipData, 
    loading, 
    error, 
    resetPayslipData, 
    downloadJSON, 
    downloadCSV,
    extractionMethod,
    processingTime,
    fileMetadata,
    maskPersonalDetails,
    setMaskPersonalDetails
  } = usePayslip();

  // Debug: Log the data received from context
  useEffect(() => {
    console.log('Results - payslipData:', payslipData);
    console.log('Results - loading:', loading);
    console.log('Results - error:', error);
    console.log('Results - extractionMethod:', extractionMethod);
    console.log('Results - processingTime:', processingTime);
    console.log('Results - fileMetadata:', fileMetadata);
  }, [payslipData, loading, error, extractionMethod, processingTime, fileMetadata]);
  const navigate = useNavigate();
  const theme = useTheme();
  const [activeSection, setActiveSection] = useState(sectionsOrder[0]?.id || '');

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 100; // Add offset for fixed header
      
      for (const section of sectionsOrder) {
        const element = document.getElementById(section.id);
        if (element) {
          const { offsetTop, offsetHeight } = element;
          if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
            setActiveSection(section.id);
            break;
          }
        }
      }
    };
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  
  const scrollToSection = (sectionId) => {
    const element = document.getElementById(sectionId);
    if (element) {
      window.scrollTo({
        top: element.offsetTop - 64, // Account for header
        behavior: 'smooth'
      });
    }
  };

  // Be defensive: if backend didn't wrap under `sections`, fall back to root
  const sections = payslipData?.sections || (payslipData && typeof payslipData === 'object' ? payslipData : {});
  useEffect(() => {
    // Debug log of sections keys to verify presence
    try {
      const keys = sections && typeof sections === 'object' ? Object.keys(sections) : [];
      console.log('Results - sections keys:', keys);
    } catch {}
  }, [sections]);
  const hasAnyData = React.useMemo(() => {
    if (!sections || typeof sections !== 'object') return false;
    const keysToCheck = ['employeeDetails','paymentDetails','paymentSummary','earnings','deductions','ytdSummary'];
    return keysToCheck.some((k) => {
      const v = sections[k];
      if (!v) return false;
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === 'object') return Object.keys(v).length > 0;
      return !!v;
    });
  }, [sections]);
  
  // Prepare data for charts
  const prepareChartData = () => {
    if (!sections.earnings && !sections.deductions) return [];

    const data = [];

    // Prepare earnings data (object or array)
    const pushEarning = (name, value) => {
      if (typeof value === 'number' && value > 0) {
        data.push({
          name: name.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()),
          value: value,
          type: 'Earnings'
        });
      }
    };
    if (sections.earnings) {
      if (Array.isArray(sections.earnings)) {
        sections.earnings.forEach(item => {
          if (!item) return;
          const name = item.description || item.Description || item.name || item.Name || item.type || item.Type;
          const raw = item.amount ?? item.Amount ?? item.value ?? item.Value ?? item.total ?? item.Total;
          const num = typeof raw === 'number' ? raw : Number(String(raw).replace(/[^0-9.\-]/g, ''));
          if (name && !isNaN(num)) pushEarning(name, num);
        });
      } else if (typeof sections.earnings === 'object') {
        Object.entries(sections.earnings).forEach(([key, value]) => {
          if (key !== 'total') pushEarning(key, value);
        });
      }
    }

    // Prepare deductions data (object or array)
    const pushDeduction = (name, value) => {
      if (typeof value === 'number' && value > 0) {
        data.push({
          name: name.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()),
          value: value,
          type: 'Deductions'
        });
      }
    };
    if (sections.deductions) {
      if (Array.isArray(sections.deductions)) {
        sections.deductions.forEach(item => {
          if (!item) return;
          const name = item.description || item.Description || item.name || item.Name || item.type || item.Type;
          const raw = item.amount ?? item.Amount ?? item.value ?? item.Value ?? item.total ?? item.Total;
          const num = typeof raw === 'number' ? raw : Number(String(raw).replace(/[^0-9.\-]/g, ''));
          if (name && !isNaN(num)) pushDeduction(name, num);
        });
      } else if (typeof sections.deductions === 'object') {
        Object.entries(sections.deductions).forEach(([key, value]) => {
          if (key !== 'total') pushDeduction(key, value);
        });
      }
    }

    return data;
  };
  
  const chartData = prepareChartData();

  const renderValue = (val) => {
    if (val === null || val === undefined) return 'N/A';
    if (typeof val === 'number') return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(val);
    return val;
  };

  const renderValueWithKey = (key, val) => {
    if (val === null || val === undefined) return 'N/A';
    const label = (key || '').toString();
    const isPercent = label.includes('%') || /rate/i.test(label);
    if (typeof val === 'number') {
      if (isPercent) return `${Number(val).toFixed(2)}%`;
      return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(val);
    }
    // If value is a string with a trailing %
    if (typeof val === 'string' && (isPercent || val.trim().endsWith('%'))) return val;
    return val;
  };

  // Masking helpers for personal details
  const maskString = (s) => {
    if (s == null) return s;
    const str = String(s);
    // Keep whitespace and basic separators, mask other visible chars
    return str.replace(/[^\s@._-]/g, '*');
  };

  const maskObjectValues = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    const out = {};
    Object.entries(obj).forEach(([k, v]) => {
      if (v == null) {
        out[k] = v;
      } else if (typeof v === 'string' || typeof v === 'number') {
        out[k] = maskString(v);
      } else if (Array.isArray(v)) {
        out[k] = v.map(item => (typeof item === 'object' ? maskObjectValues(item) : maskString(item)));
      } else if (typeof v === 'object') {
        out[k] = maskObjectValues(v);
      } else {
        out[k] = v;
      }
    });
    return out;
  };

  const renderSectionCard = (title, content) => {
    if (!content) return null;
    if (Array.isArray(content) && content.length === 0) return null;
    if (!Array.isArray(content) && typeof content === 'object' && Object.keys(content).length === 0) return null;

    // Helper to render array rows (e.g., breakdown arrays)
    const renderArrayRows = (arr) => (
      <List dense>
        {arr.map((item, idx) => {
          if (item == null) return null;
          if (typeof item === 'object') {
            const label = item.description || item.Description || item.name || item.Name || item.type || item.Type || `Item ${idx+1}`;
            const value = item.amount ?? item.Amount ?? item.value ?? item.Value ?? item.total ?? item.Total ?? '';
            return (
              <ListItem disableGutters key={idx}>
                <Grid container spacing={2}>
                  <Grid item xs={6} sm={4} md={3}>
                    <Typography variant="body2" color="textSecondary">{label}</Typography>
                  </Grid>
                  <Grid item xs={6} sm={8} md={9}>
                    <Typography variant="body1">{renderValue(value)}</Typography>
                  </Grid>
                </Grid>
              </ListItem>
            );
          }
          // Primitive value: show as-is with index
          return (
            <ListItem disableGutters key={idx}>
              <ListItemText primary={renderValue(item)} />
            </ListItem>
          );
        })}
      </List>
    );

    return (
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
            {title}
          </Typography>
          <Divider sx={{ mb: 2 }} />
          {Array.isArray(content) ? (
            renderArrayRows(content)
          ) : (
            <List dense>
              {Object.entries(content).map(([key, value]) => (
                <React.Fragment key={key}>
                  {value !== null && value !== undefined && (
                    <ListItem disableGutters>
                      <Grid container spacing={2}>
                        <Grid item xs={6} sm={4} md={3}>
                          <Typography variant="body2" color="textSecondary">
                            {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                          </Typography>
                        </Grid>
                        <Grid item xs={6} sm={8} md={9}>
                          <Typography variant="body1">
                            {renderValueWithKey(key, value)}
                          </Typography>
                        </Grid>
                      </Grid>
                    </ListItem>
                  )}
                </React.Fragment>
              ))}
            </List>
          )}
        </CardContent>
      </Card>
    );
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <Box textAlign="center">
          <CircularProgress size={60} thickness={4} />
          <Typography variant="h6" sx={{ mt: 2 }}>Processing your payslip...</Typography>
          {extractionMethod && (
            <Chip 
              label={`Using ${extractionMethod} extraction`} 
              color={extractionMethod === 'LLM' ? 'primary' : 'default'} 
              size="small" 
              sx={{ mt: 2 }}
            />
          )}
          {processingTime && (
            <Typography variant="caption" display="block" sx={{ mt: 1 }}>
              Processing time: {processingTime.toFixed(2)} seconds
            </Typography>
          )}
        </Box>
      </Box>
    );
  }

  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined) return 'N/A';
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(amount);
  };

  const renderStickyHeader = () => (
    <AppBar position="sticky" color="default" elevation={1} sx={{ top: 0, zIndex: theme.zIndex.appBar - 1 }}>
      <Toolbar variant="dense" sx={{ bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}>
          <IconButton 
            edge="start" 
            color="inherit" 
            onClick={() => navigate('/')}
            sx={{ mr: 2 }}
          >
            <ArrowBackIcon />
          </IconButton>
          
          <Typography variant="h6" noWrap sx={{ flexGrow: 1 }}>
            {(maskPersonalDetails && sections.employeeDetails?.employeeName)
              ? maskString(sections.employeeDetails.employeeName)
              : (sections.employeeDetails?.employeeName || 'Payslip Analysis')}
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FormControlLabel
              control={
                <Switch
                  color="primary"
                  checked={!!maskPersonalDetails}
                  onChange={(e) => setMaskPersonalDetails(e.target.checked)}
                  size="small"
                />
              }
              label="Hide Personal Info"
              sx={{ mr: 1 }}
            />
            {extractionMethod && (
              <Tooltip title={`Using ${extractionMethod} extraction`}>
                <Chip 
                  label={extractionMethod} 
                  size="small" 
                  color={extractionMethod === 'LLM' ? 'primary' : 'default'}
                  sx={{ fontWeight: 'medium' }}
                />
              </Tooltip>
            )}
            
            {processingTime && (
              <Tooltip title="Processing time">
                <Chip 
                  label={`${processingTime.toFixed(2)}s`} 
                  size="small" 
                  variant="outlined"
                />
              </Tooltip>
            )}
            
            <Tooltip title="Download JSON">
              <IconButton 
                color="primary" 
                onClick={downloadJSON}
                size="small"
              >
                <SaveAltIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Download CSV">
              <IconButton 
                color="primary" 
                onClick={downloadCSV}
                size="small"
              >
                <TableChartIcon />
              </IconButton>
            </Tooltip>
            
            <Button 
              variant="contained" 
              color="primary" 
              size="small" 
              onClick={() => navigate('/')}
              startIcon={<DescriptionIcon />}
              sx={{ ml: 1 }}
            >
              New Analysis
            </Button>
          </Box>
        </Box>
      </Toolbar>
      
      {/* Summary Bar */}
      <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', py: 1, px: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="subtitle2" color="inherit">
              Pay Period: {sections.paymentDetails?.payPeriod || 'N/A'}
            </Typography>
          </Grid>
          <Grid item xs={4} sm={2}>
            <Box textAlign="center">
              <Typography variant="caption" display="block" color="inherit" sx={{ opacity: 0.8 }}>Gross Pay</Typography>
              <Typography variant="subtitle1" fontWeight="bold">
                {formatCurrency(sections.paymentSummary?.grossPay)}
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={4} sm={2}>
            <Box textAlign="center">
              <Typography variant="caption" display="block" color="inherit" sx={{ opacity: 0.8 }}>Deductions</Typography>
              <Typography variant="subtitle1" fontWeight="bold">
                {formatCurrency(sections.paymentSummary?.totalDeductions)}
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={4} sm={2}>
            <Box textAlign="center">
              <Typography variant="caption" display="block" color="inherit" sx={{ opacity: 0.8 }}>Net Pay</Typography>
              <Typography variant="subtitle1" fontWeight="bold">
                {formatCurrency(sections.paymentSummary?.netPay)}
              </Typography>
            </Box>
          </Grid>
        </Grid>
      </Box>
      
      {/* Section Navigation */}
      <Tabs
        value={activeSection}
        onChange={(e, newValue) => scrollToSection(newValue)}
        variant="scrollable"
        scrollButtons="auto"
        textColor="primary"
        indicatorColor="primary"
        sx={{ 
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
          '& .MuiTab-root': {
            minWidth: 'auto',
            px: 2,
            py: 1.5,
            textTransform: 'none',
            fontWeight: 'medium',
            '&.Mui-selected': {
              fontWeight: 'bold'
            }
          }
        }}
      >
        {sectionsOrder.map((section) => (
          <Tab 
            key={section.id} 
            value={section.id} 
            label={section.label} 
            onClick={() => scrollToSection(section.id)}
          />
        ))}
      </Tabs>
    </AppBar>
  );

  return (
    <Box>
      <div id="back-to-top-anchor" />
      {renderStickyHeader()}
      
      <Container maxWidth="lg" sx={{ py: 4 }}>
        {error && (
          <Box mb={3} id="error-alert">
            <Alert severity="error" sx={{ mb: 3 }}>
              <Typography variant="subtitle1">Error Processing Document</Typography>
              <Typography variant="body2">{error}</Typography>
              {fileMetadata && (
                <Box mt={1}>
                  <Typography variant="caption" display="block">
                    <strong>File:</strong> {fileMetadata.name} ({fileMetadata.size} KB)
                  </Typography>
                  <Typography variant="caption" display="block">
                    <strong>Type:</strong> {fileMetadata.type}
                  </Typography>
                </Box>
              )}
            </Alert>
            <Button 
              variant="outlined" 
              color="primary" 
              startIcon={<ArrowBackIcon />}
              onClick={() => navigate('/')}
            >
              Back to Upload
            </Button>
          </Box>
        )}
        
        {sections && hasAnyData ? (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Alert severity="info" sx={{ mb: 2 }}>
                Displaying all extracted information grouped into sections. Use the download button to export the full report.
              </Alert>
            </Grid>
            
            {/* Main Content */}
            <Grid item xs={12} md={9}>
              {/* Employee Details */}
              <Box id="employee-details" sx={{ mb: 4, pt: 2 }}>
                <Typography variant="h5" gutterBottom>Employee Information</Typography>
                {renderSectionCard(
                  'Personal Details', 
                  maskPersonalDetails ? maskObjectValues(sections.employeeDetails) : sections.employeeDetails
                )}
              </Box>
              
              {/* Payment Details */}
              <Box id="payment-details" sx={{ mb: 4, pt: 2 }}>
                <Typography variant="h5" gutterBottom>Payment Details</Typography>
                {renderSectionCard('Payment Information', sections.paymentDetails)}
              </Box>
              
              {/* Payment Summary */}
              <Box id="payment-summary" sx={{ mb: 4, pt: 2 }}>
                <Typography variant="h5" gutterBottom>Payment Summary</Typography>
                {renderSectionCard('Summary', sections.paymentSummary)}
              </Box>
              
              {/* Earnings */}
              <Box id="earnings" sx={{ mb: 4, pt: 2 }}>
                <Typography variant="h5" gutterBottom>Earnings</Typography>
                {(() => {
                  const hasEarnings = Array.isArray(sections.earnings)
                    ? sections.earnings.length > 0
                    : sections.earnings && Object.keys(sections.earnings).length > 0;
                  if (hasEarnings) return renderSectionCard('Earnings Breakdown', sections.earnings);
                  // Fallback: show Gross Pay if available
                  const fallback = sections.paymentSummary && sections.paymentSummary.grossPay != null
                    ? { grossPay: sections.paymentSummary.grossPay }
                    : null;
                  return fallback ? renderSectionCard('Earnings (Summary)', fallback) : (
                    <Typography variant="body2" color="textSecondary">No earnings breakdown found.</Typography>
                  );
                })()}
                
                {chartData.filter(item => item.type === 'Earnings').length > 0 && (
                  <Card variant="outlined" sx={{ mt: 2, mb: 3 }}>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>Earnings Distribution</Typography>
                      <Box height={300}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={chartData.filter(item => item.type === 'Earnings')}
                              cx="50%"
                              cy="50%"
                              labelLine={false}
                              outerRadius={80}
                              fill="#8884d8"
                              dataKey="value"
                              nameKey="name"
                              label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                            >
                              {chartData
                                .filter(item => item.type === 'Earnings')
                                .map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <RechartsTooltip 
                              formatter={(value) => formatCurrency(value)}
                            />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      </Box>
                    </CardContent>
                  </Card>
                )}
              </Box>
              
              {/* Deductions */}
              <Box id="deductions" sx={{ mb: 4, pt: 2 }}>
                <Typography variant="h5" gutterBottom>Deductions</Typography>
                {(() => {
                  const hasDeductions = Array.isArray(sections.deductions)
                    ? sections.deductions.length > 0
                    : sections.deductions && Object.keys(sections.deductions).length > 0;
                  if (hasDeductions) return renderSectionCard('Deductions Breakdown', sections.deductions);
                  // Fallback from payment summary components
                  const ps = sections.paymentSummary || {};
                  const fallback = {};
                  if (ps.taxAmount != null) fallback['Tax Amount'] = ps.taxAmount;
                  if (ps.nationalInsurance != null) fallback['National Insurance'] = ps.nationalInsurance;
                  if (ps.totalDeductions != null) fallback['Total Deductions'] = ps.totalDeductions;
                  return Object.keys(fallback).length > 0 ? (
                    renderSectionCard('Deductions (Summary)', fallback)
                  ) : (
                    <Typography variant="body2" color="textSecondary">No deductions breakdown found.</Typography>
                  );
                })()}
                
                {chartData.filter(item => item.type === 'Deductions').length > 0 && (
                  <Card variant="outlined" sx={{ mt: 2, mb: 3 }}>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>Deductions Overview</Typography>
                      <Box height={300}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={chartData.filter(item => item.type === 'Deductions')}
                            margin={{
                              top: 5,
                              right: 30,
                              left: 20,
                              bottom: 5,
                            }}
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
                            <YAxis 
                              tickFormatter={(value) => `£${value}`}
                            />
                            <RechartsTooltip 
                              formatter={(value) => `£${value}`}
                            />
                            <Legend />
                            <Bar dataKey="value" name="Amount" fill="#8884d8">
                              {chartData
                                .filter(item => item.type === 'Deductions')
                                .map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </Box>
                    </CardContent>
                  </Card>
                )}
              </Box>
              
              {/* YTD Summary */}
              <Box id="ytd" sx={{ mb: 4, pt: 2 }}>
                <Typography variant="h5" gutterBottom>Year-to-Date Summary</Typography>
                {renderSectionCard('YTD Totals', sections.ytdSummary)}
                
                {sections.paymentHistory && sections.paymentHistory.length > 0 && (
                  <Card variant="outlined" sx={{ mt: 2, mb: 3 }}>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>Payment History</Typography>
                      <Box height={300}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={sections.paymentHistory}
                            margin={{
                              top: 5,
                              right: 30,
                              left: 20,
                              bottom: 5,
                            }}
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="payPeriod" />
                            <YAxis 
                              tickFormatter={(value) => `$${value}`}
                            />
                            <RechartsTooltip 
                              formatter={(value) => [formatCurrency(value), 'Amount']}
                            />
                            <Legend />
                            <Line 
                              type="monotone" 
                              dataKey="grossPay" 
                              name="Gross Pay" 
                              stroke="#0088FE" 
                              activeDot={{ r: 8 }} 
                            />
                            <Line 
                              type="monotone" 
                              dataKey="netPay" 
                              name="Net Pay" 
                              stroke="#00C49F" 
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </Box>
                    </CardContent>
                  </Card>
                )}
              </Box>
            </Grid>
            
            {/* Sidebar */}
            <Grid item xs={12} md={3}>
              <Card variant="outlined" sx={{ position: 'sticky', top: 100 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom>Document Navigation</Typography>
                  <List dense>
                    {sectionsOrder.map((section) => (
                      <ListItem 
                        button 
                        key={section.id}
                        selected={activeSection === section.id}
                        onClick={() => scrollToSection(section.id)}
                        sx={{
                          borderRadius: 1,
                          mb: 0.5,
                          '&.Mui-selected': {
                            bgcolor: 'primary.light',
                            '&:hover': {
                              bgcolor: 'primary.light',
                            },
                            '& .MuiListItemText-primary': {
                              color: 'primary.contrastText',
                              fontWeight: 'medium'
                            }
                          }
                        }}
                      >
                        <ListItemText primary={section.label} />
                      </ListItem>
                    ))}
                  </List>
                  
                  <Divider sx={{ my: 2 }} />
                  
                  <Button
                    fullWidth
                    variant="contained"
                    color="primary"
                    startIcon={<DescriptionIcon />}
                    onClick={() => navigate('/')}
                    sx={{ mb: 1 }}
                  >
                    New Analysis
                  </Button>
                  
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<FileDownloadIcon />}
                    onClick={downloadJSON}
                    sx={{ mb: 1 }}
                  >
                    Download JSON
                  </Button>
                  
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<TableChartIcon />}
                    onClick={downloadCSV}
                  >
                    Download CSV
                  </Button>
                </CardContent>
              </Card>
              
              {fileMetadata && (
                <Card variant="outlined" sx={{ mt: 2 }}>
                  <CardContent>
                    <Typography variant="subtitle2" gutterBottom>Document Info</Typography>
                    <List dense>
                      <ListItem disableGutters>
                        <ListItemIcon sx={{ minWidth: 32 }}>
                          <DescriptionIcon fontSize="small" color="action" />
                        </ListItemIcon>
                        <ListItemText 
                          primary={fileMetadata.name} 
                          secondary={`${(fileMetadata.size / 1024).toFixed(2)} KB`} 
                        />
                      </ListItem>
                      
                      {extractionMethod && (
                        <ListItem disableGutters>
                          <ListItemIcon sx={{ minWidth: 32 }}>
                            <MenuBookIcon fontSize="small" color="action" />
                          </ListItemIcon>
                          <ListItemText 
                            primary="Extraction Method" 
                            secondary={extractionMethod} 
                          />
                        </ListItem>
                      )}
                      
                      {processingTime && (
                        <ListItem disableGutters>
                          <ListItemIcon sx={{ minWidth: 32 }}>
                            <TrendingUpIcon fontSize="small" color="action" />
                          </ListItemIcon>
                          <ListItemText 
                            primary="Processing Time" 
                            secondary={`${processingTime.toFixed(2)} seconds`} 
                          />
                        </ListItem>
                      )}
                    </List>
                  </CardContent>
                </Card>
              )}
            </Grid>
          </Grid>
        ) : (
          <Box textAlign="center" py={8}>
            <Typography variant="h6" color="textSecondary" gutterBottom>
              No payslip data available
            </Typography>
            <Typography variant="body2" color="textSecondary" paragraph>
              We couldn't find any structured payslip data to display.
            </Typography>

            {/* Fallback: show raw payload if present */}
            {payslipData && (
              <Card variant="outlined" sx={{ textAlign: 'left', maxWidth: 960, mx: 'auto', mb: 2 }}>
                <CardContent>
                  <Typography variant="subtitle1" gutterBottom>Raw Result (debug)</Typography>
                  <List dense>
                    {Object.entries((payslipData.data && typeof payslipData.data === 'object') ? payslipData.data : payslipData)
                      .slice(0, 50)
                      .map(([k, v]) => (
                        <ListItem key={k} disableGutters>
                          <Grid container spacing={2}>
                            <Grid item xs={4} md={3}>
                              <Typography variant="body2" color="textSecondary">{String(k)}</Typography>
                            </Grid>
                            <Grid item xs={8} md={9}>
                              <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
                                {typeof v === 'object' ? JSON.stringify(v, null, 2) : String(v)}
                              </Typography>
                            </Grid>
                          </Grid>
                        </ListItem>
                      ))}
                  </List>
                </CardContent>
              </Card>
            )}

            <Button 
              variant="contained" 
              color="primary" 
              startIcon={<ArrowBackIcon />}
              onClick={() => navigate('/')}
              sx={{ mt: 2 }}
            >
              Back to Upload
            </Button>
          </Box>
        )}
      </Container>
      
      <ScrollTop>
        <Fab color="primary" size="small" aria-label="scroll back to top">
          <KeyboardArrowUpIcon />
        </Fab>
      </ScrollTop>
    </Box>
  );
};

export default Results;
