import React from 'react';
import { 
  Container, 
  Typography, 
  List, 
  ListItem, 
  ListItemText, 
  ListItemIcon, 
  Paper,
  Divider,
  Box,
  IconButton
} from '@mui/material';
import DescriptionIcon from '@mui/icons-material/Description';
import DeleteIcon from '@mui/icons-material/Delete';
import { usePayslip } from '../context/PayslipContext';
import { format } from 'date-fns';

const History = () => {
  const { history, clearHistory, deleteHistoryItem } = usePayslip();

  const handleDelete = (e, index) => {
    e.stopPropagation();
    deleteHistoryItem(index);
  };

  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to clear all history?')) {
      clearHistory();
    }
  };

  if (history.length === 0) {
    return (
      <Container maxWidth="md" sx={{ mt: 4 }}>
        <Paper elevation={3} sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="h6" color="textSecondary">
            No history available
          </Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
            Your analyzed payslips will appear here
          </Typography>
        </Paper>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" component="h1">
          Analysis History
        </Typography>
        <IconButton 
          color="error" 
          onClick={handleClearHistory}
          title="Clear all history"
          sx={{ textTransform: 'none' }}
        >
          Clear All
        </IconButton>
      </Box>
      
      <Paper elevation={3}>
        <List>
          {history.map((item, index) => (
            <React.Fragment key={index}>
              <ListItem 
                sx={{ 
                  '&:hover': { 
                    backgroundColor: 'action.hover',
                    '& .MuiIconButton-root': { visibility: 'visible' }
                  } 
                }}
                secondaryAction={
                  <IconButton 
                    edge="end" 
                    aria-label="delete"
                    onClick={(e) => handleDelete(e, index)}
                    sx={{ visibility: 'hidden' }}
                  >
                    <DeleteIcon />
                  </IconButton>
                }
              >
                <ListItemIcon>
                  <DescriptionIcon />
                </ListItemIcon>
                <ListItemText
                  primary={item.fileName}
                  secondary={format(new Date(item.timestamp), 'PPpp')}
                  primaryTypographyProps={{ noWrap: true }}
                  secondaryTypographyProps={{ noWrap: true }}
                  sx={{ 
                    mr: 4,
                    '& .MuiListItemText-primary': {
                      fontWeight: 'medium'
                    }
                  }}
                />
              </ListItem>
              {index < history.length - 1 && <Divider component="li" />}
            </React.Fragment>
          ))}
        </List>
      </Paper>
    </Container>
  );
};

export default History;
