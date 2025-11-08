import React from 'react';
import {
  Container,
  Typography,
  Box,
  Paper,
  List,
  ListItem,
  ListItemText,
  Divider,
  Link
} from '@mui/material';

const Help = () => {
  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 6 }}>
      <Typography variant="h4" gutterBottom>
        Help & Documentation
      </Typography>

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Getting Started
        </Typography>
        <List>
          <ListItem>
            <ListItemText
              primary="Upload a payslip"
              secondary="Go to Upload, choose a PDF, PNG or JPG payslip (max 10MB), then click Analyze."
            />
          </ListItem>
          <ListItem>
            <ListItemText
              primary="View results"
              secondary="After processing, you'll be redirected to Results where sections like Payment Summary, Earnings, Deductions and YTD are shown."
            />
          </ListItem>
          <ListItem>
            <ListItemText
              primary="History"
              secondary="The app stores only the file name and the time the analysis was run. No financial data is saved."
            />
          </ListItem>
        </List>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          FAQ
        </Typography>
        <Box>
          <Typography variant="subtitle1">Which data do you store?</Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            Only the file name and timestamp of analysis are saved locally in your browser (localStorage). No payslip contents are stored.
          </Typography>

          <Typography variant="subtitle1">Why are Earnings/Deductions empty?</Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            If the extractor can't find a detailed breakdown in your payslip, the app shows a summary instead. Try uploading a higher-quality PDF if possible.
          </Typography>

          <Typography variant="subtitle1">Can I export my results?</Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            Yes. Use the Download JSON or Download CSV buttons in the Results page.
          </Typography>
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Troubleshooting
        </Typography>
        <List>
          <ListItem>
            <ListItemText
              primary="I don't see updates after changes"
              secondary="Try a hard refresh (Ctrl+Shift+R). If using Docker, rebuild containers."
            />
          </ListItem>
          <Divider component="li" />
          <ListItem>
            <ListItemText
              primary="Upload fails"
              secondary="Ensure the file is under 10MB and is a supported type (PDF/PNG/JPG)."
            />
          </ListItem>
        </List>
        <Typography variant="body2" color="text.secondary">
          Need more help? Contact support or check the project README.
        </Typography>
      </Paper>
    </Container>
  );
};

export default Help;
