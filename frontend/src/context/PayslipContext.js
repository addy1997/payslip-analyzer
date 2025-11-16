import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';
import { useSnackbar } from 'notistack';

const PayslipContext = createContext();

export const usePayslip = () => {
  return useContext(PayslipContext);
};

// Snackbar message types
export const SNACKBAR_TYPES = {
  SUCCESS: 'success',
  ERROR: 'error',
  WARNING: 'warning',
  INFO: 'info'
};

// Normalize various backend response shapes into the exact structure Results.js expects
// Expected shape:
// {
//   sections: {
//     employeeDetails: {},
//     paymentDetails: {},
//     paymentSummary: { grossPay, totalDeductions, netPay },
//     earnings: {},
//     deductions: {},
//     ytdSummary: {},
//     paymentHistory: []
//   },
//   metadata: {}
// }
const normalizePayslip = (input) => {
  if (!input || typeof input !== 'object') {
    return { sections: {}, metadata: {} };
  }

  // Support if payload already has sections
  const src = input.sections && typeof input.sections === 'object' ? input.sections : input;

  const get = (obj, keys, fallback) => {
    for (const k of keys) {
      if (obj && Object.prototype.hasOwnProperty.call(obj, k) && obj[k] != null) return obj[k];
    }
    return fallback;
  };

  const toNumber = (val) => {
    if (val == null) return undefined;
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const cleaned = val.replace(/[^0-9.\-]/g, '');
      const parsed = parseFloat(cleaned);
      return isNaN(parsed) ? undefined : parsed;
    }
    return undefined;
  };

  // Map Payment Summary: support backend keys with spaces under payment_summary
  let paymentSummary = {};
  const paymentSummaryCandidate = get(src, ['paymentSummary', 'payment_summary', 'Payment Summary', 'Pay and Tax'], {});
  if (paymentSummaryCandidate && typeof paymentSummaryCandidate === 'object') {
    const ps = paymentSummaryCandidate;
    paymentSummary = {
      grossPay: toNumber(ps.grossPay ?? ps.gross_pay ?? ps['Gross Pay'] ?? ps['Gross Pay (period)']),
      totalDeductions: toNumber(ps.totalDeductions ?? ps.total_deductions ?? ps['Total Deductions'] ?? ps['Total Deductions (period)']),
      netPay: toNumber(ps.netPay ?? ps.net_pay ?? ps['Net Pay']),
      totalPay: toNumber(ps.totalPay ?? ps.total_pay ?? ps['Total Pay']),
      taxAmount: toNumber(ps.taxAmount ?? ps.tax_amount ?? ps['Tax Amount'] ?? ps['Tax Amount (period)']),
      nationalInsurance: toNumber(ps.nationalInsurance ?? ps.national_insurance ?? ps['National Insurance'] ?? ps['National Insurance (period)']),
      effectiveTaxRate: toNumber(ps.effectiveTaxRate ?? ps['Effective Tax Rate (%)'])
    };
    // Remove undefined keys
    Object.keys(paymentSummary).forEach(k => paymentSummary[k] === undefined && delete paymentSummary[k]);
    // If we couldn't map any numeric fields, fallback to raw candidate for display
    if (Object.keys(paymentSummary).length === 0 && Object.keys(ps).length > 0) {
      paymentSummary = ps;
    }
  }

  // Earnings: backend may provide array of {description, amount}
  // Support multiple possible keys from various extractors
  let earnings = get(
    src,
    [
      'earnings',
      'Earnings',
      'earning_details',
      'earnings_details',
      'earnings_breakdown',
      'Earnings Breakdown',
      'Additions',
      'Gross Earnings (Breakdown)'
    ],
    {}
  );
  if (Array.isArray(earnings)) {
    const obj = {};
    earnings.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const desc = item.description || item.Description || item.name || item.Name || item.type || item.Type;
      if (!desc) return;
      const rawAmt = item.amount ?? item.Amount ?? item.value ?? item.Value ?? item.total ?? item.Total;
      const num = toNumber(rawAmt);
      obj[desc] = (num === undefined) ? rawAmt : num;
    });
    earnings = obj;
  } else if (typeof earnings === 'object' && earnings != null) {
    // Convert any currency strings to numbers, but preserve original if parsing fails
    const normalized = {};
    Object.entries(earnings).forEach(([k, v]) => {
      const num = toNumber(v);
      normalized[k] = (num === undefined) ? v : num;
    });
    earnings = normalized;
  }

  // Deductions: similar handling with broader key support
  let deductions = get(
    src,
    [
      'deductions',
      'Deductions',
      'deduction_details',
      'deductions_details',
      'Deductions Breakdown',
      'deductions_breakdown',
      'Deductions (Breakdown)'
    ],
    {}
  );
  if (Array.isArray(deductions)) {
    const obj = {};
    deductions.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const desc = item.description || item.Description || item.name || item.Name || item.type || item.Type;
      if (!desc) return;
      const rawAmt = item.amount ?? item.Amount ?? item.value ?? item.Value ?? item.total ?? item.Total;
      const num = toNumber(rawAmt);
      obj[desc] = (num === undefined) ? rawAmt : num;
    });
    deductions = obj;
  } else if (typeof deductions === 'object' && deductions != null) {
    const normalized = {};
    Object.entries(deductions).forEach(([k, v]) => {
      const num = toNumber(v);
      normalized[k] = (num === undefined) ? v : num;
    });
    deductions = normalized;
  }

  // Employee details; also derive employeeName when available for the header
  const employeeDetailsRaw = get(src, ['employeeDetails', 'employee_details', 'Employee Details'], {}) || {};
  const employeeDetails = { ...employeeDetailsRaw };
  employeeDetails.employeeName = employeeDetails.employeeName || employeeDetails.name || employeeDetails['Name'];

  // Payment details; derive payPeriod for the header
  const paymentDetailsRaw = get(src, ['paymentDetails', 'payment_details', 'Payroll Details'], {}) || {};
  const paymentDetails = { ...paymentDetailsRaw };
  paymentDetails.payPeriod = paymentDetails.payPeriod || paymentDetails['Pay Period'];

  // YTD/Cumulative mapping
  let ytdSummary = get(src, ['ytdSummary', 'ytd', 'ytd_summary', 'Cumulative (Year-to-Date)'], {}) || {};
  if (typeof ytdSummary === 'object' && ytdSummary != null) {
    // Convert currency strings to numbers where applicable
    const normalized = {};
    Object.entries(ytdSummary).forEach(([k, v]) => {
      const num = toNumber(v);
      normalized[k] = (num === undefined) ? v : num;
    });
    ytdSummary = normalized;
  }

  const sections = {
    employeeDetails,
    paymentDetails,
    paymentSummary,
    earnings,
    deductions,
    ytdSummary,
    paymentHistory: get(src, ['paymentHistory', 'payment_history'], []) || []
  };

  return {
    sections,
    metadata: get(input, ['metadata', 'meta'], {}) || {}
  };
};

// Initialize state from localStorage if available
const getInitialState = () => {
  try {
    const savedState = localStorage.getItem('payslipState');
    const savedHistory = JSON.parse(localStorage.getItem('payslipHistory') || '[]');
    const savedMaskPref = localStorage.getItem('maskPersonalDetails');
    
    return {
      payslipData: null,
      loading: false,
      error: null,
      extractionMethod: '',
      processingTime: 0,
      fileMetadata: null,
      history: savedHistory || [],
      maskPersonalDetails: savedMaskPref === 'true'
    };
  } catch (error) {
    console.error('Error loading saved state:', error);
    return {
      payslipData: null,
      loading: false,
      error: null,
      extractionMethod: '',
      processingTime: 0,
      fileMetadata: null,
      history: [],
      maskPersonalDetails: false
    };
  }
};

const initialState = getInitialState();

export const PayslipProvider = ({ children }) => {
  const [state, setState] = useState(initialState);
  const { enqueueSnackbar } = useSnackbar();
  
  // Destructure state for easier access
  const { payslipData, loading, error, extractionMethod, processingTime, fileMetadata, history, maskPersonalDetails } = state;
  
  // Save state to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('payslipState', JSON.stringify({
        ...state,
        timestamp: Date.now()
      }));
    } catch (error) {
      console.error('Error saving state to localStorage:', error);
    }
  }, [state]);

  // Persist mask preference independently for quick access
  useEffect(() => {
    try {
      localStorage.setItem('maskPersonalDetails', String(maskPersonalDetails));
    } catch (error) {
      console.error('Error saving mask preference:', error);
    }
  }, [maskPersonalDetails]);
  
  // Helper function to update state
  const updateState = (updates) => {
    setState(prev => ({
      ...prev,
      ...updates
    }));
  };

  const showMessage = useCallback((message, variant = SNACKBAR_TYPES.INFO) => {
    enqueueSnackbar(message, { 
      variant,
      autoHideDuration: variant === SNACKBAR_TYPES.ERROR ? 6000 : 3000,
      anchorOrigin: {
        vertical: 'bottom',
        horizontal: 'right',
      },
    });
  }, [enqueueSnackbar]);

  // Allow setting processed result from async job flow
  const setProcessedResult = useCallback((apiResult, extractionMethodVal = 'unknown', processingTimeVal = 0) => {
    // apiResult could be the whole API payload { success, data, metadata }
    // or already normalized { sections, metadata }
    let normalized;
    let extraction = extractionMethodVal;
    try {
      if (apiResult && apiResult.data) {
        normalized = normalizePayslip(apiResult.data);
        extraction = apiResult.metadata?.extraction_method || extractionMethodVal;
      } else {
        normalized = normalizePayslip(apiResult);
      }
    } catch (e) {
      normalized = { sections: {}, metadata: {} };
    }

    updateState({
      payslipData: normalized,
      extractionMethod: extraction || 'unknown',
      processingTime: processingTimeVal,
      loading: false,
      error: null
    });
  }, []);

  // Generic updater for nested fields (e.g., 'sections.paymentSummary.grossPay')
  const updateField = useCallback((path, value) => {
    setState(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const parts = path.split('.');
      let cur = next;
      for (let i = 0; i < parts.length - 1; i++) {
        if (cur[parts[i]] == null) cur[parts[i]] = {};
        cur = cur[parts[i]];
      }
      cur[parts[parts.length - 1]] = value;
      return next;
    });
  }, []);

  // Toggle/Set mask preference
  const setMaskPersonalDetails = useCallback((value) => {
    setState(prev => ({
      ...prev,
      maskPersonalDetails: Boolean(value)
    }));
  }, []);

  const processPayslip = async (file) => {
    const startTime = Date.now();
    
    // Update loading and reset error state
    updateState({
      loading: true,
      error: null,
      fileMetadata: {
        name: file.name,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified
      }
    });
    
    // Validate file
    if (!file) {
      const error = 'No file selected';
      updateState({ error });
      showMessage(error, SNACKBAR_TYPES.ERROR);
      throw new Error(error);
    }
    
    // Check file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      const error = 'File size exceeds 10MB limit';
      updateState({ error });
      showMessage(error, SNACKBAR_TYPES.ERROR);
      throw new Error(error);
    }
    
    showMessage(`Processing ${file.name}...`, SNACKBAR_TYPES.INFO);
    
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

      const processingTime = (Date.now() - startTime) / 1000;
      const extractionMethod = data.data.metadata?.extraction_method || 'unknown';
      
      // Transform the data to match the expected structure
      const transformedData = normalizePayslip(data.data);
      
      // Update state with the processed data
      updateState({
        payslipData: transformedData,
        extractionMethod,
        processingTime,
        loading: false,
        error: null
      });
      
      showMessage(
        `Payslip processed in ${processingTime.toFixed(2)}s (${extractionMethod.toUpperCase()})`,
        SNACKBAR_TYPES.SUCCESS
      );
      
      return data;
    } catch (err) {
      console.error('Error in processPayslip:', err);
      const errorMessage = err.message || 'An error occurred while processing the payslip';
      updateState({ 
        error: errorMessage,
        loading: false 
      });
      showMessage(errorMessage, SNACKBAR_TYPES.ERROR);
      throw new Error(errorMessage);
    }
  };

  const analyzeManualEntry = async (formData) => {
    updateState({
      loading: true,
      error: null
    });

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

      // Transform the data to match the expected structure
      const transformedData = normalizePayslip(data);
      
      // Update state with the analyzed data
      updateState({
        payslipData: transformedData,
        loading: false,
        error: null,
        extractionMethod: 'manual',
        processingTime: 0.5 // Default processing time for manual entry
      });
      
      return data;
    } catch (err) {
      const errorMessage = err.message || 'An error occurred while analyzing the payslip';
      updateState({
        error: errorMessage,
        loading: false
      });
      throw new Error(errorMessage);
    }
  };

  const resetPayslipData = useCallback(() => {
    updateState({
      payslipData: {
        sections: {
          employeeDetails: {},
          paymentDetails: {},
          paymentSummary: {},
          earnings: {},
          deductions: {},
          ytd: {}
        },
        metadata: {}
      },
      error: null,
      extractionMethod: '',
      processingTime: 0,
      fileMetadata: null
    });
    showMessage('Session reset. You can now upload a new payslip.', SNACKBAR_TYPES.INFO);
  }, [showMessage]);
  
  const downloadJSON = useCallback(() => {
    if (!payslipData) {
      showMessage('No payslip data available to download', SNACKBAR_TYPES.WARNING);
      return;
    }
    
    try {
      const dataStr = JSON.stringify(payslipData, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
      
      const exportFileDefaultName = `payslip-${new Date().toISOString().split('T')[0]}.json`;
      
      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();
      
      showMessage('JSON file downloaded successfully!', SNACKBAR_TYPES.SUCCESS);
    } catch (err) {
      console.error('Error downloading JSON:', err);
      showMessage('Failed to download JSON file', SNACKBAR_TYPES.ERROR);
    }
  }, [payslipData, showMessage]);
  
  const downloadCSV = useCallback(() => {
    if (!payslipData) {
      showMessage('No payslip data available to download', SNACKBAR_TYPES.WARNING);
      return;
    }

    try {
      // Create CSV content for earnings
      let csvContent = 'Type,Description,Amount\n';

      // Add employee details if available
      const sectionsRef = payslipData.sections || {};
      if (sectionsRef.employeeDetails) {
        csvContent += '\nEmployee Details\n';
        Object.entries(sectionsRef.employeeDetails).forEach(([key, value]) => {
          csvContent += `${key},${value}\n`;
        });
        csvContent += '\n';
      }

      // Add payment details if available
      if (sectionsRef.paymentDetails) {
        csvContent += 'Payment Details\n';
        Object.entries(sectionsRef.paymentDetails).forEach(([key, value]) => {
          csvContent += `${key},${value}\n`;
        });
        csvContent += '\n';
      }

      // Add earnings
      if (sectionsRef.earnings) {
        csvContent += 'Earnings\n';
        Object.entries(sectionsRef.earnings).forEach(([key, value]) => {
          if (key !== 'total' && typeof value === 'number') {
            csvContent += `${key},${value}\n`;
          }
        });
        csvContent += '\n';
      }

      // Add deductions
      if (sectionsRef.deductions) {
        csvContent += 'Deductions\n';
        Object.entries(sectionsRef.deductions).forEach(([key, value]) => {
          if (key !== 'total' && typeof value === 'number') {
            csvContent += `${key},${value}\n`;
          }
        });
        csvContent += '\n';
      }

      // Add payment summary if available
      if (sectionsRef.paymentSummary) {
        csvContent += 'Payment Summary\n';
        Object.entries(sectionsRef.paymentSummary).forEach(([key, value]) => {
          csvContent += `${key},${value}\n`;
        });
      }

      const exportFileDefaultName = `payslip-${new Date().toISOString().split('T')[0]}.csv`;

      const linkElement = document.createElement('a');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);

      linkElement.setAttribute('href', url);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();

      // Clean up
      URL.revokeObjectURL(url);

      showMessage('CSV file downloaded successfully!', SNACKBAR_TYPES.SUCCESS);
    } catch (err) {
      console.error('Error downloading CSV:', err);
      showMessage('Failed to download CSV file', SNACKBAR_TYPES.ERROR);
    }
  }, [payslipData, showMessage]);
  
  // Add to history function
  const addToHistory = useCallback((fileName) => {
    const newHistory = [{
      fileName,
      timestamp: new Date().toISOString()
    }, ...(state.history || [])].slice(0, 50); // Keep last 50 items
    
    try {
      localStorage.setItem('payslipHistory', JSON.stringify(newHistory));
    } catch (error) {
      console.error('Error saving history to localStorage:', error);
    }
    
    setState(prev => ({
      ...prev,
      history: newHistory
    }));
    
    return newHistory;
  }, [state.history]);

  // Clear history function
  const clearHistory = useCallback(() => {
    localStorage.removeItem('payslipHistory');
    setState(prev => ({
      ...prev,
      history: []
    }));
  }, []);

  // Delete history item function
  const deleteHistoryItem = useCallback((index) => {
    const newHistory = state.history.filter((_, i) => i !== index);
    try {
      localStorage.setItem('payslipHistory', JSON.stringify(newHistory));
    } catch (error) {
      console.error('Error updating history in localStorage:', error);
    }
    setState(prev => ({
      ...prev,
      history: newHistory
    }));
  }, [state.history]);

  // Update processPayslip to add to history
  const processPayslipWithHistory = useCallback(async (file) => {
    const result = await processPayslip(file);
    if (result) {
      addToHistory(file.name);
    }
    return result;
  }, [processPayslip, addToHistory]);

  // Context value
  const contextValue = {
    ...state,
    processPayslip: processPayslipWithHistory,
    analyzeManualEntry,
    resetPayslipData,
    showMessage,
    history: state.history || [],
    addToHistory,
    clearHistory,
    deleteHistoryItem,
    setProcessedResult,
    updateField,
    setMaskPersonalDetails,
  };

  return (
    <PayslipContext.Provider value={contextValue}>
      {children}
    </PayslipContext.Provider>
  );
};

export default PayslipContext;
