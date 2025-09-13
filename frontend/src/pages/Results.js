import React from 'react';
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
  CircularProgress
} from '@mui/material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import ReceiptIcon from '@mui/icons-material/Receipt';
import EventIcon from '@mui/icons-material/Event';
import BadgeIcon from '@mui/icons-material/Badge';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import DescriptionIcon from '@mui/icons-material/Description';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { usePayslip } from '../context/PayslipContext';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

const Results = () => {
  const { payslipData, loading, error, resetPayslipData } = usePayslip();
  const navigate = useNavigate();

  const sections = payslipData?.sections || null;
  
  // Prepare data for charts
  const prepareChartData = () => {
    if (!sections) return [];
    
    // Earnings and Deductions for pie chart
    const earnings = sections.earnings?.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0) || 0;
    const deductions = sections.deductions?.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0) || 0;
    
    // Prepare data for bar chart (earnings breakdown)
    const earningsData = sections.earnings?.map(item => ({
      name: item.description,
      value: parseFloat(item.amount) || 0
    })) || [];
    
    // Prepare data for deductions bar chart
    const deductionsData = sections.deductions?.map(item => ({
      name: item.description,
      value: Math.abs(parseFloat(item.amount)) || 0
    })) || [];
    
    // Prepare data for payment history (if available)
    const paymentHistory = [];
    if (sections.payment_history) {
      Object.entries(sections.payment_history).forEach(([key, value]) => {
        if (key !== 'Current') {
          paymentHistory.push({
            name: key,
            netPay: parseFloat(value.net_pay) || 0,
            grossPay: parseFloat(value.gross_pay) || 0,
            tax: parseFloat(value.tax) || 0
          });
        }
      });
    }
    
    // Sort payment history by date
    paymentHistory.sort((a, b) => new Date(a.name) - new Date(b.name));
    
    return {
      earnings,
      deductions,
      earningsData,
      deductionsData,
      paymentHistory: paymentHistory.slice(0, 6) // Show last 6 months
    };
  };
  
  const chartData = prepareChartData();

  const renderValue = (val) => {
    if (val === null || val === undefined || val === '') return 'N/A';
    return String(val);
  };

  const renderSectionCard = (title, content) => {
    // content can be array (table rows) or object (label/value map) or string
    return (
      <Card elevation={3} sx={{ mb: 3 }} key={title}>
        <CardContent>
          <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
            <DescriptionIcon color="primary" sx={{ mr: 1 }} />
            {title}
          </Typography>
          <Divider sx={{ mb: 2 }} />
          {Array.isArray(content) ? (
            <List>
              {content.length === 0 && (
                <ListItem><ListItemText primary="No items" /></ListItem>
              )}
              {content.map((row, idx) => (
                <ListItem key={idx} divider>
                  <ListItemText primary={row.Description || row.description || `Item ${idx + 1}`} secondary={renderValue(row.Amount || row.amount)} />
                </ListItem>
              ))}
            </List>
          ) : typeof content === 'object' && content !== null ? (
            <List>
              {Object.entries(content).map(([k, v]) => (
                <ListItem key={k} divider>
                  <ListItemIcon><ReceiptIcon color="action" /></ListItemIcon>
                  <ListItemText primary={k} secondary={renderValue(v)} />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography variant="body1">{renderValue(content)}</Typography>
          )}
        </CardContent>
      </Card>
    );
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress />
        <Typography variant="h6" sx={{ ml: 2 }}>Processing your payslip...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ m: 3 }}>
        {error}
        <Box sx={{ mt: 2 }}>
          <Button 
            variant="contained" 
            color="primary" 
            onClick={() => navigate('/upload')}
            startIcon={<ArrowBackIcon />}
          >
            Back to Upload
          </Button>
        </Box>
      </Alert>
    );
  }

  if (!payslipData) {
    return (
      <Alert severity="info" sx={{ m: 3 }}>
        No payslip data found. Please upload a payslip first.
        <Box sx={{ mt: 2 }}>
          <Button 
            variant="contained" 
            color="primary" 
            onClick={() => navigate('/upload')}
            startIcon={<ArrowBackIcon />}
          >
            Back to Upload
          </Button>
        </Box>
      </Alert>
    );
  }

  const {
    employee_name,
    employee_id,
    pay_date,
    pay_period,
    basic_salary,
    gross_pay,
    net_pay,
    tax_code,
    tax_amount,
    tax_percentage,
    national_insurance,
    pension_contributions,
    other_deductions = {}
  } = payslipData;

  // Prepare data for charts
  const incomeData = [
    { name: 'Basic Salary', value: basic_salary || 0 },
    { name: 'Overtime', value: (gross_pay || 0) - (basic_salary || 0) },
  ].filter(item => item.value > 0);

  const deductionData = [
    { name: 'Tax', value: tax_amount || 0 },
    { name: 'National Insurance', value: national_insurance || 0 },
    { name: 'Pension', value: pension_contributions || 0 },
    ...Object.entries(other_deductions).map(([key, value]) => ({
      name: key.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' '),
      value: value || 0
    }))
  ].filter(item => item.value > 0);

  const handleNewUpload = () => {
    resetPayslipData();
    navigate('/upload');
  };

  const handleDownloadPDF = () => {
    // This would be implemented with a PDF generation library
    console.log('Generating PDF...');
  };

  const formatCurrency = (amount) => {
    if (amount === null || amount === undefined) return 'N/A';
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  // Render chart components
  const renderEarningsPieChart = () => (
    <Card elevation={3} sx={{ p: 2, mb: 3 }}>
      <Typography variant="h6" gutterBottom>Earnings Distribution</Typography>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData.earningsData}
            cx="50%"
            cy="50%"
            labelLine={false}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
            label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
          >
            {chartData.earningsData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(value) => [`£${value.toFixed(2)}`, 'Amount']} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </Card>
  );

  const renderDeductionsBarChart = () => (
    <Card elevation={3} sx={{ p: 2, mb: 3 }}>
      <Typography variant="h6" gutterBottom>Deductions Breakdown</Typography>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart
          data={chartData.deductionsData}
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis />
          <Tooltip formatter={(value) => [`£${value}`, 'Amount']} />
          <Legend />
          <Bar dataKey="value" fill="#8884d8" name="Deduction Amount" />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );

  const renderPaymentHistoryChart = () => (
    <Card elevation={3} sx={{ p: 2, mb: 3 }}>
      <Typography variant="h6" gutterBottom>Payment History (Last 6 Months)</Typography>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart
          data={chartData.paymentHistory}
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis />
          <Tooltip 
            formatter={(value, name) => [`£${value}`, name === 'netPay' ? 'Net Pay' : name === 'grossPay' ? 'Gross Pay' : 'Tax']}
            labelFormatter={(label) => `Period: ${label}`}
          />
          <Legend />
          <Line type="monotone" dataKey="grossPay" stroke="#8884d8" name="Gross Pay" />
          <Line type="monotone" dataKey="netPay" stroke="#82ca9d" name="Net Pay" />
          <Line type="monotone" dataKey="tax" stroke="#ff7300" name="Tax" />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3, alignItems: 'center' }}>
        <Typography variant="h4" component="h1">
          Payslip Analysis
        </Typography>
        <Box>
          <Button
            variant="outlined"
            onClick={handleNewUpload}
            startIcon={<ArrowBackIcon />}
            sx={{ mr: 1 }}
          >
            New Upload
          </Button>
          <Button
            variant="contained"
            color="primary"
            onClick={handleDownloadPDF}
            startIcon={<FileDownloadIcon />}
          >
            Download Report
          </Button>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {sections ? (
          <>
            <Grid item xs={12}>
              <Alert severity="info" sx={{ mb: 2 }}>
                Displaying all extracted information grouped into sections. Use the download button to export the full report.
              </Alert>
            </Grid>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <Typography variant="h4" gutterBottom>Payslip Analytics</Typography>
              </Grid>
              
              {/* Charts Row 1 */}
              <Grid item xs={12} md={6}>
                {chartData.earningsData.length > 0 && renderEarningsPieChart()}
              </Grid>
              <Grid item xs={12} md={6}>
                {chartData.deductionsData.length > 0 && renderDeductionsBarChart()}
              </Grid>
              
              {/* Payment History Chart */}
              {chartData.paymentHistory.length > 0 && (
                <Grid item xs={12}>
                  {renderPaymentHistoryChart()}
                </Grid>
              )}
              
              {/* Payslip Details */}
              <Grid item xs={12}>
                <Typography variant="h5" gutterBottom>Payslip Details</Typography>
              </Grid>
              
              <Grid item xs={12} md={6}>
                {sections.employee_details && renderSectionCard('Employee Details', sections.employee_details)}
                {sections.payment_details && renderSectionCard('Payment Details', sections.payment_details)}
                {sections.payment_summary && renderSectionCard('Payment Summary', sections.payment_summary)}
              </Grid>
              <Grid item xs={12} md={6}>
                {sections.earnings && sections.earnings.length > 0 && renderSectionCard('Earnings', sections.earnings)}
                {sections.deductions && sections.deductions.length > 0 && renderSectionCard('Deductions', sections.deductions)}
                {sections.employer_contributions && renderSectionCard('Employer Contributions', sections.employer_contributions)}
                {sections.payment_history && renderSectionCard('Payment History', sections.payment_history)}
              </Grid>
            </Grid>
            <Grid item xs={12} md={6}>
              {renderSectionCard('Deductions (Breakdown)', sections['Deductions (Breakdown)'])}
            </Grid>
            {sections['Message from your Employer'] && (
              <Grid item xs={12}>
                {renderSectionCard('Message from your Employer', sections['Message from your Employer'])}
              </Grid>
            )}
            {sections['Pension Message'] && (
              <Grid item xs={12}>
                {renderSectionCard('Pension Message', sections['Pension Message'])}
              </Grid>
            )}
          </>
        ) : (
          <>
          {/* Employee Info Card */}
          <Grid item xs={12} md={4}>
          <Card elevation={3}>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <BadgeIcon color="primary" sx={{ mr: 1 }} />
                Employee Information
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <List>
                <ListItem>
                  <ListItemText 
                    primary={employee_name || 'Not specified'} 
                    secondary="Employee Name" 
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary={employee_id || 'Not specified'} 
                    secondary="Employee ID" 
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary={pay_date || 'N/A'} 
                    secondary="Pay Date" 
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary={pay_period || 'N/A'} 
                    secondary="Pay Period" 
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary={tax_code || 'N/A'} 
                    secondary="Tax Code" 
                  />
                </ListItem>
              </List>
            </CardContent>
          </Card>

          {/* Tax Information Card */}
          <Card elevation={3} sx={{ mt: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <ReceiptIcon color="primary" sx={{ mr: 1 }} />
                Tax Information
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <List>
                <ListItem>
                  <ListItemText 
                    primary={formatCurrency(tax_amount)} 
                    secondary="Tax Deducted" 
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary={tax_percentage ? `${tax_percentage.toFixed(2)}%` : 'N/A'} 
                    secondary="Effective Tax Rate" 
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary={tax_code || 'N/A'} 
                    secondary="Tax Code" 
                  />
                </ListItem>
              </List>
              <Button 
                variant="outlined" 
                size="small" 
                fullWidth
                href="https://www.gov.uk/check-income-tax-current-year"
                target="_blank"
                rel="noopener noreferrer"
              >
                Check Your Tax Code
              </Button>
            </CardContent>
          </Card>
        </Grid>

        {/* Main Content */}
        <Grid item xs={12} md={8}>
          <Card elevation={3} sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <AttachMoneyIcon color="primary" sx={{ mr: 1 }} />
                Payment Summary
              </Typography>
              <Divider sx={{ mb: 3 }} />
              
              <Grid container spacing={2}>
                <Grid item xs={12} md={4}>
                  <Box textAlign="center" p={2} bgcolor="#f5f5f5" borderRadius={1}>
                    <Typography variant="subtitle2" color="text.secondary">Gross Pay</Typography>
                    <Typography variant="h5" color="primary">
                      {formatCurrency(gross_pay)}
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box textAlign="center" p={2} bgcolor="#f5f5f5" borderRadius={1}>
                    <Typography variant="subtitle2" color="text.secondary">Total Deductions</Typography>
                    <Typography variant="h5" color="error">
                      {formatCurrency((gross_pay || 0) - (net_pay || 0))}
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box textAlign="center" p={2} bgcolor="#e8f5e9" borderRadius={1}>
                    <Typography variant="subtitle2" color="text.secondary">Net Pay</Typography>
                    <Typography variant="h5" color="success.main">
                      {formatCurrency(net_pay)}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>

              {/* Income Breakdown */}
              <Box mt={4}>
                <Typography variant="subtitle1" gutterBottom>Income Breakdown</Typography>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={incomeData}>
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Bar dataKey="value" fill="#8884d8" name="Amount">
                      {incomeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>

              {/* Deductions Breakdown */}
              <Box mt={4}>
                <Typography variant="subtitle1" gutterBottom>Deductions</Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <List>
                      {deductionData.slice(0, Math.ceil(deductionData.length / 2)).map((item, index) => (
                        <ListItem key={index} divider>
                          <ListItemText 
                            primary={item.name} 
                            secondary={formatCurrency(item.value)} 
                          />
                          <Chip 
                            label={`${((item.value / (gross_pay || 1)) * 100).toFixed(1)}%`} 
                            size="small" 
                            color="secondary"
                            variant="outlined"
                          />
                        </ListItem>
                      ))}
                    </List>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={deductionData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                          nameKey="name"
                          label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                        >
                          {deductionData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => formatCurrency(value)} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </Grid>
                </Grid>
              </Box>

              {/* Year-to-Date Summary */}
              {payslipData.year_to_date && Object.keys(payslipData.year_to_date).length > 0 && (
                <Box mt={4}>
                  <Typography variant="subtitle1" gutterBottom>Year-to-Date Summary</Typography>
                  <Grid container spacing={2}>
                    {Object.entries(payslipData.year_to_date).map(([key, value]) => (
                      <Grid item xs={6} sm={4} key={key}>
                        <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                          <Typography variant="body2" color="text.secondary">
                            {key.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                          </Typography>
                          <Typography variant="h6">
                            {typeof value === 'number' ? formatCurrency(value) : value}
                          </Typography>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>
                </Box>
              )}

              {/* Helpful Links */}
              <Box mt={4}>
                <Typography variant="subtitle1" gutterBottom>Helpful Resources</Typography>
                <Grid container spacing={2}>
                  {[
                    { text: 'Check your tax code', url: 'https://www.gov.uk/check-income-tax-current-year' },
                    { text: 'National Insurance contributions', url: 'https://www.gov.uk/national-insurance' },
                    { text: 'Pension contributions', url: 'https://www.gov.uk/tax-on-pension' },
                    { text: 'Report a wrong tax code', url: 'https://www.gov.uk/tell-hmrc-change-of-details' },
                  ].map((item, index) => (
                    <Grid item xs={12} sm={6} key={index}>
                      <Button 
                        variant="outlined" 
                        fullWidth 
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.text}
                      </Button>
                    </Grid>
                  ))}
                </Grid>
              </Box>
            </CardContent>
          </Card>
        </Grid>
          </>
        )}
      </Grid>
    </Box>
  );
};

export default Results;
