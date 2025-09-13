import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Box, 
  Button, 
  Typography, 
  Container, 
  Grid, 
  Card, 
  CardContent, 
  CardActions,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Paper
} from '@mui/material';
import UploadIcon from '@mui/icons-material/Upload';
import DescriptionIcon from '@mui/icons-material/Description';
import BarChartIcon from '@mui/icons-material/BarChart';
import SecurityIcon from '@mui/icons-material/Security';
import HelpIcon from '@mui/icons-material/Help';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';

const features = [
  {
    icon: <UploadIcon color="primary" sx={{ fontSize: 40 }} />,
    title: 'Easy Upload',
    description: 'Simply upload your payslip in PDF or image format, or enter the details manually.'
  },
  {
    icon: <BarChartIcon color="primary" sx={{ fontSize: 40 }} />,
    title: 'Detailed Analysis',
    description: 'Get a comprehensive breakdown of your income, taxes, and deductions.'
  },
  {
    icon: <TrendingUpIcon color="primary" sx={{ fontSize: 40 }} />,
    title: 'Trend Tracking',
    description: 'Track your earnings and deductions over time with visual charts.'
  },
  {
    icon: <SecurityIcon color="primary" sx={{ fontSize: 40 }} />,
    title: 'Secure & Private',
    description: 'Your data stays on your device. We don\'t store your sensitive information.'
  }
];

const Home = () => {
  const navigate = useNavigate();

  const handleGetStarted = () => {
    navigate('/upload');
  };

  return (
    <Box>
      {/* Hero Section */}
      <Box 
        sx={{
          bgcolor: 'primary.main',
          color: 'white',
          pt: 8,
          pb: 6,
          mb: 4,
          background: 'linear-gradient(135deg, #1976d2 0%, #1565c0 100%)'
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={4} alignItems="center">
            <Grid item xs={12} md={7}>
              <Typography 
                component="h1" 
                variant="h2" 
                gutterBottom 
                sx={{
                  fontWeight: 700,
                  lineHeight: 1.2,
                  mb: 2
                }}
              >
                Understand Your Payslip
              </Typography>
              <Typography 
                variant="h5" 
                sx={{ 
                  mb: 4,
                  opacity: 0.9,
                  fontWeight: 300
                }}
              >
                Upload your payslip and get a clear, detailed breakdown of your earnings, 
                taxes, and deductions in seconds.
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Button 
                  variant="contained" 
                  color="secondary" 
                  size="large"
                  onClick={handleGetStarted}
                  startIcon={<UploadIcon />}
                  sx={{
                    px: 4,
                    py: 1.5,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontSize: '1.1rem',
                    fontWeight: 600,
                    boxShadow: 3
                  }}
                >
                  Upload Payslip
                </Button>
                <Button 
                  variant="outlined" 
                  color="inherit" 
                  size="large"
                  onClick={() => document.getElementById('how-it-works').scrollIntoView({ behavior: 'smooth' })}
                  sx={{
                    px: 4,
                    py: 1.5,
                    borderRadius: 2,
                    borderWidth: 2,
                    textTransform: 'none',
                    fontSize: '1.1rem',
                    '&:hover': {
                      borderWidth: 2,
                      bgcolor: 'rgba(255, 255, 255, 0.1)'
                    }
                  }}
                >
                  Learn More
                </Button>
              </Box>
            </Grid>
            <Grid item xs={12} md={5} sx={{ display: { xs: 'none', md: 'block' } }}>
              <Box 
                component="img"
                src="/payslip-illustration.svg"
                alt="Payslip illustration"
                sx={{
                  width: '100%',
                  maxWidth: 500,
                  height: 'auto',
                  filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.1))'
                }}
              />
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Features Section */}
      <Container maxWidth="lg" sx={{ py: 8 }} id="features">
        <Typography 
          variant="h3" 
          align="center" 
          gutterBottom 
          sx={{ 
            fontWeight: 700,
            mb: 6,
            color: 'text.primary'
          }}
        >
          How It Works
        </Typography>
        
        <Grid container spacing={4}>
          {features.map((feature, index) => (
            <Grid item xs={12} sm={6} md={3} key={index}>
              <Card 
                elevation={2} 
                sx={{ 
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'transform 0.3s, box-shadow 0.3s',
                  '&:hover': {
                    transform: 'translateY(-8px)',
                    boxShadow: 6
                  }
                }}
              >
                <CardContent sx={{ flexGrow: 1, textAlign: 'center', p: 4 }}>
                  <Box sx={{ mb: 2 }}>
                    {feature.icon}
                  </Box>
                  <Typography variant="h5" component="h3" gutterBottom>
                    {feature.title}
                  </Typography>
                  <Typography variant="body1" color="text.secondary">
                    {feature.description}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* How It Works Section */}
      <Box bgcolor="background.paper" py={8} id="how-it-works">
        <Container maxWidth="md">
          <Typography 
            variant="h3" 
            align="center" 
            gutterBottom 
            sx={{ 
              fontWeight: 700,
              mb: 6,
              color: 'text.primary'
            }}
          >
            Simple & Secure
          </Typography>
          
          <Paper elevation={0} sx={{ p: 4, borderRadius: 2, bgcolor: 'background.default' }}>
            <List>
              {[
                'Upload your payslip in PDF or image format (PNG, JPG, JPEG)',
                'Our system automatically extracts and analyzes the data',
                'View a detailed breakdown of your earnings and deductions',
                'Get insights into your tax code and national insurance',
                'Export your analysis for your records'
              ].map((text, index) => (
                <ListItem key={index} sx={{ py: 1.5 }}>
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    <Box 
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        bgcolor: 'primary.main',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white'
                      }}
                    >
                      {index + 1}
                    </Box>
                  </ListItemIcon>
                  <ListItemText 
                    primary={text} 
                    primaryTypographyProps={{ variant: 'h6', fontWeight: 400 }}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Container>
      </Box>

      {/* CTA Section */}
      <Box 
        sx={{
          bgcolor: 'background.paper',
          py: 8,
          borderTop: '1px solid',
          borderColor: 'divider'
        }}
      >
        <Container maxWidth="md" align="center">
          <AccountBalanceIcon color="primary" sx={{ fontSize: 60, mb: 2 }} />
          <Typography variant="h3" gutterBottom sx={{ fontWeight: 700 }}>
            Ready to Analyze Your Payslip?
          </Typography>
          <Typography 
            variant="h6" 
            color="text.secondary" 
            sx={{ 
              mb: 4,
              maxWidth: 700,
              mx: 'auto',
              fontWeight: 400
            }}
          >
            Take control of your finances by understanding exactly where your money is going.
          </Typography>
          <Button 
            variant="contained" 
            color="primary" 
            size="large"
            onClick={handleGetStarted}
            startIcon={<UploadIcon />}
            sx={{
              px: 6,
              py: 1.5,
              borderRadius: 2,
              textTransform: 'none',
              fontSize: '1.1rem',
              fontWeight: 600,
              boxShadow: 3
            }}
          >
            Get Started for Free
          </Button>
          
          <Box mt={4}>
            <Typography variant="body2" color="text.secondary">
              No account required • Your data stays private • 100% free
            </Typography>
          </Box>
        </Container>
      </Box>

      {/* Footer */}
      <Box 
        component="footer" 
        sx={{ 
          py: 4,
          bgcolor: 'background.paper',
          borderTop: '1px solid',
          borderColor: 'divider'
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={4} justifyContent="space-between">
            <Grid item xs={12} md={4}>
              <Typography variant="h6" color="primary" gutterBottom>
                Payslip Analyzer
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Understand your payslip and take control of your finances.
              </Typography>
            </Grid>
            <Grid item xs={12} md={2}>
              <Typography variant="subtitle1" gutterBottom>Resources</Typography>
              <List dense>
                {[
                  { text: 'Help Center', url: '#' },
                  { text: 'Privacy Policy', url: '#' },
                  { text: 'Terms of Service', url: '#' },
                ].map((item, index) => (
                  <ListItem key={index} disableGutters>
                    <Button 
                      href={item.url} 
                      size="small" 
                      sx={{ 
                        textTransform: 'none',
                        color: 'text.secondary',
                        p: 0,
                        '&:hover': {
                          color: 'primary.main',
                          bgcolor: 'transparent'
                        }
                      }}
                    >
                      {item.text}
                    </Button>
                  </ListItem>
                ))}
              </List>
            </Grid>
            <Grid item xs={12} md={2}>
              <Typography variant="subtitle1" gutterBottom>Official Links</Typography>
              <List dense>
                {[
                  { text: 'HMRC', url: 'https://www.gov.uk/government/organisations/hm-revenue-customs' },
                  { text: 'Check Tax Code', url: 'https://www.gov.uk/check-income-tax-current-year' },
                  { text: 'National Insurance', url: 'https://www.gov.uk/national-insurance' },
                ].map((item, index) => (
                  <ListItem key={index} disableGutters>
                    <Button 
                      href={item.url} 
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small" 
                      sx={{ 
                        textTransform: 'none',
                        color: 'text.secondary',
                        p: 0,
                        '&:hover': {
                          color: 'primary.main',
                          bgcolor: 'transparent'
                        }
                      }}
                    >
                      {item.text}
                    </Button>
                  </ListItem>
                ))}
              </List>
            </Grid>
          </Grid>
          <Box mt={4} pt={2} borderTop={1} borderColor="divider">
            <Typography variant="body2" color="text.secondary" align="center">
              © {new Date().getFullYear()} Payslip Analyzer. All rights reserved.
            </Typography>
          </Box>
        </Container>
      </Box>
    </Box>
  );
};

export default Home;
