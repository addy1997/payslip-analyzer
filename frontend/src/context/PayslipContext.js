import React, { createContext, useState, useContext } from 'react';

const PayslipContext = createContext();

export const usePayslip = () => {
  return useContext(PayslipContext);
};

export const PayslipProvider = ({ children }) => {
  const [payslipData, setPayslipData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const processPayslip = async (file) => {
    setLoading(true);
    setError(null);
    
    // Validate file
    if (!file) {
      const error = 'No file selected';
      setError(error);
      throw new Error(error);
    }
    
    // Check file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      const error = 'File size exceeds 10MB limit';
      setError(error);
      throw new Error(error);
    }
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      console.log('Uploading file...', file.name, 'Size:', file.size, 'bytes');
      
      const response = await fetch('/api/payslip/upload', {
        method: 'POST',
        body: formData,
        // Don't set Content-Type header, let the browser set it with the correct boundary
      });

      const data = await response.json();
      console.log('API Response:', data);
      
      if (!response.ok || !data.success) {
        const errorMsg = data.error || 
                        (data.data && data.data.error) || 
                        'Failed to process payslip';
        console.error('Error processing payslip:', errorMsg, data);
        throw new Error(errorMsg);
      }

      if (!data.data) {
        throw new Error('No data received from server');
      }

      setPayslipData(data.data);
      return data;
    } catch (err) {
      console.error('Error in processPayslip:', err);
      const errorMessage = err.message || 'An error occurred while processing the payslip';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const analyzeManualEntry = async (formData) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/payslip/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze payslip data');
      }

      setPayslipData(data);
      return data;
    } catch (err) {
      setError(err.message || 'An error occurred while analyzing the payslip');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const resetPayslipData = () => {
    setPayslipData(null);
    setError(null);
  };

  const value = {
    payslipData,
    loading,
    error,
    processPayslip,
    analyzeManualEntry,
    resetPayslipData,
  };

  return (
    <PayslipContext.Provider value={value}>
      {children}
    </PayslipContext.Provider>
  );
};

export default PayslipContext;
