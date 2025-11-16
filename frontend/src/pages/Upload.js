import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { usePayslip } from '../context/PayslipContext';
import { useMutation } from '@tanstack/react-query';
import { 
  Box, 
  Button, 
  Typography, 
  Paper, 
  Stepper, 
  Step, 
  StepLabel, 
  CircularProgress,
  Alert,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Card,
  CardContent
} from '@mui/material';
import UploadIcon from '@mui/icons-material/Upload';
import DescriptionIcon from '@mui/icons-material/Description';

const steps = ['Upload Document', 'Review & Confirm', 'View Results'];

const Upload = () => {
  const [activeStep, setActiveStep] = useState(0);
  const [file, setFile] = useState(null);
  const [manualMode, setManualMode] = useState(false);
  const [formData, setFormData] = useState({
    grossPay: '',
    netPay: '',
    taxCode: '1257L',
    payDate: new Date().toISOString().split('T')[0],
  });
  
  const { processPayslip, analyzeManualEntry, loading, error, setProcessedResult, showMessage } = usePayslip();
  const [jobLoading, setJobLoading] = useState(false);
  const [jobId, setJobId] = useState(null);
  const navigate = useNavigate();

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'image/*': ['.png', '.jpg', '.jpeg']
    },
    maxFiles: 1,
    onDrop: acceptedFiles => {
      if (acceptedFiles.length > 0) {
        setFile(acceptedFiles[0]);
      }
    },
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      let result;
      if (manualMode) {
        result = await analyzeManualEntry({
          gross_pay: parseFloat(formData.grossPay),
          net_pay: parseFloat(formData.netPay),
          tax_code: formData.taxCode,
          pay_date: formData.payDate,
        });
      } else if (file) {
        // Submit async job and poll status
        setJobLoading(true);
        const formData = new FormData();
        formData.append('file', file);
        const resp = await fetch('/api/payslip/submit', { method: 'POST', body: formData });
        const json = await resp.json();
        if (!resp.ok || !json.success) {
          throw new Error(json.error || 'Failed to submit job');
        }
        setJobId(json.job_id);
        // Poll status
        const start = Date.now();
        await new Promise((resolve, reject) => {
          const interval = setInterval(async () => {
            try {
              const s = await fetch(`/api/payslip/status/${json.job_id}`);
              const sj = await s.json();
              if (!s.ok || !sj.success) {
                clearInterval(interval);
                reject(new Error(sj.error || 'Job status error'));
                return;
              }
              if (sj.status === 'finished') {
                clearInterval(interval);
                if (sj.result && sj.result.success && sj.result.data) {
                  const processingTime = (Date.now() - start) / 1000;
                  // Normalize shape identical to processPayslip flow handled inside Results; keep data as-is
                  setProcessedResult(sj.result, sj.result.metadata?.extraction_method || 'unknown', processingTime);
                  resolve(sj.result);
                } else {
                  reject(new Error(sj.result?.error || 'Job finished without data'));
                }
              } else if (sj.status === 'failed') {
                clearInterval(interval);
                reject(new Error(sj.error || 'Job failed'));
              }
            } catch (err) {
              clearInterval(interval);
              reject(err);
            }
          }, 1000);
        });
        setJobLoading(false);
        result = { success: true };
      } else {
        throw new Error('Please upload a file or fill in the manual form');
      }
      
      console.log('Processed data:', result);
      
      // Navigate to results after a short delay to ensure state is updated
      setTimeout(() => {
        navigate('/results');
      }, 100);
      
    } catch (error) {
      console.error('Error processing payslip:', error);
      // Show error to user
      showMessage(`Error: ${error.message || 'Failed to process payslip'}`, 'error');
      setJobLoading(false);
    }
  };

  const handleBack = () => {
    setActiveStep((prevStep) => prevStep - 1);
  };

  const handleNext = () => {
    setActiveStep((prevStep) => prevStep + 1);
  };

  const toggleManualMode = () => {
    setManualMode(!manualMode);
    setFile(null);
  };

  return (
    <Box sx={{ maxWidth: 800, margin: '0 auto', p: 3 }}>
      <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
        {steps.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>

      <Paper elevation={3} sx={{ p: 4, mb: 4 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {activeStep === 0 && (
          <Box>
            <Typography variant="h5" gutterBottom>
              {manualMode ? 'Enter Payslip Details Manually' : 'Upload Your Payslip'}
            </Typography>
            
            <Button 
              onClick={toggleManualMode}
              variant="outlined"
              sx={{ mb: 3 }}
            >
              {manualMode ? 'Switch to File Upload' : 'Or Enter Details Manually'}
            </Button>

            {manualMode ? (
              <Box component="form" onSubmit={handleSubmit}>
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Gross Pay (£)"
                      name="grossPay"
                      type="number"
                      value={formData.grossPay}
                      onChange={handleInputChange}
                      required
                      margin="normal"
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Net Pay (£)"
                      name="netPay"
                      type="number"
                      value={formData.netPay}
                      onChange={handleInputChange}
                      required
                      margin="normal"
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth margin="normal">
                      <InputLabel>Tax Code</InputLabel>
                      <Select
                        name="taxCode"
                        value={formData.taxCode}
                        onChange={handleInputChange}
                        label="Tax Code"
                        required
                      >
                        <MenuItem value="1257L">1257L (Standard)</MenuItem>
                        <MenuItem value="BR">BR (Basic Rate)</MenuItem>
                        <MenuItem value="D0">D0 (Higher Rate)</MenuItem>
                        <MenuItem value="D1">D1 (Additional Rate)</MenuItem>
                        <MenuItem value="NT">NT (No Tax)</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Pay Date"
                      name="payDate"
                      type="date"
                      value={formData.payDate}
                      onChange={handleInputChange}
                      required
                      margin="normal"
                      InputLabelProps={{
                        shrink: true,
                      }}
                    />
                  </Grid>
                </Grid>
              </Box>
            ) : (
              <Box
                {...getRootProps()}
                sx={{
                  border: '2px dashed #1976d2',
                  borderRadius: 2,
                  p: 4,
                  textAlign: 'center',
                  cursor: 'pointer',
                  backgroundColor: isDragActive ? 'rgba(25, 118, 210, 0.04)' : 'transparent',
                  transition: 'background-color 0.2s ease',
                }}
              >
                <input {...getInputProps()} />
                <UploadIcon color="primary" sx={{ fontSize: 48, mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  {isDragActive ? 'Drop the file here' : 'Drag & drop your payslip here, or click to select'}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Supported formats: PDF, PNG, JPG (max 16MB)
                </Typography>
                {file && (
                  <Card variant="outlined" sx={{ mt: 2, textAlign: 'left' }}>
                    <CardContent sx={{ display: 'flex', alignItems: 'center' }}>
                      <DescriptionIcon color="action" sx={{ mr: 2 }} />
                      <div>
                        <Typography variant="subtitle1">{file.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {(file.size / 1024).toFixed(2)} KB
                        </Typography>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </Box>
            )}
          </Box>
        )}

        {activeStep === 1 && (
          <Box>
            <Typography variant="h5" gutterBottom>
              Review Your Information
            </Typography>
            <Typography>Please review the extracted information before proceeding.</Typography>
            {/* Preview of extracted data would go here */}
          </Box>
        )}

        {activeStep === 2 && (
          <Box>
            <Typography variant="h5" gutterBottom>
              Processing Complete
            </Typography>
            <Typography>Your payslip has been processed successfully!</Typography>
          </Box>
        )}
      </Paper>

      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Button
          onClick={handleBack}
          disabled={activeStep === 0 || loading}
          variant="outlined"
        >
          Back
        </Button>
        
        {activeStep === steps.length - 1 ? (
          <Button
            variant="contained"
            color="primary"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} /> : 'View Results'}
          </Button>
        ) : (
          <Button
            variant="contained"
            color="primary"
            onClick={handleSubmit}
            disabled={(manualMode ? !formData.grossPay || !formData.netPay : !file) || loading || jobLoading}
          >
            {(loading || jobLoading) ? <CircularProgress size={24} /> : 'Next'}
          </Button>
        )}
      </Box>
    </Box>
  );
};

export default Upload;
