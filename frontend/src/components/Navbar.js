import React, { useState } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { 
  AppBar, 
  Toolbar, 
  Typography, 
  Button, 
  IconButton, 
  useScrollTrigger, 
  Slide, 
  Box, 
  Container,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Avatar,
  Tooltip
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import UploadIcon from '@mui/icons-material/Upload';
import BarChartIcon from '@mui/icons-material/BarChart';
import HomeIcon from '@mui/icons-material/Home';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import HelpIcon from '@mui/icons-material/Help';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import SettingsIcon from '@mui/icons-material/Settings';
import { styled, alpha } from '@mui/material/styles';

const StyledAppBar = styled(AppBar)(({ theme }) => ({
  backgroundColor: 'white',
  color: theme.palette.text.primary,
  boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
  transition: 'all 0.3s ease',
  '&.scrolled': {
    boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
    backgroundColor: alpha(theme.palette.background.paper, 0.95),
    backdropFilter: 'blur(10px)'
  }
}));

const NavButton = styled(Button)(({ theme }) => ({
  margin: theme.spacing(0, 1),
  textTransform: 'none',
  fontWeight: 500,
  '&:hover': {
    backgroundColor: alpha(theme.palette.primary.main, 0.05),
  },
  '&.active': {
    color: theme.palette.primary.main,
    fontWeight: 600,
  }
}));

const Navbar = () => {
  const [anchorEl, setAnchorEl] = useState(null);
  const [mobileMoreAnchorEl, setMobileMoreAnchorEl] = useState(null);
  const location = useLocation();
  const trigger = useScrollTrigger({
    disableHysteresis: true,
    threshold: 50,
  });

  const isMenuOpen = Boolean(anchorEl);
  const isMobileMenuOpen = Boolean(mobileMoreAnchorEl);

  const handleProfileMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMobileMenuClose = () => {
    setMobileMoreAnchorEl(null);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    handleMobileMenuClose();
  };

  const handleMobileMenuOpen = (event) => {
    setMobileMoreAnchorEl(event.currentTarget);
  };

  const menuId = 'primary-search-account-menu';
  const renderMenu = (
    <Menu
      anchorEl={anchorEl}
      anchorOrigin={{
        vertical: 'top',
        horizontal: 'right',
      }}
      id={menuId}
      keepMounted
      transformOrigin={{
        vertical: 'top',
        horizontal: 'right',
      }}
      open={isMenuOpen}
      onClose={handleMenuClose}
    >
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', minWidth: 200 }}>
        <Avatar sx={{ width: 40, height: 40, mr: 2 }}>
          <AccountCircleIcon />
        </Avatar>
        <Box>
          <Typography variant="subtitle1" noWrap>
            John Doe
          </Typography>
          <Typography variant="body2" color="text.secondary">
            john@example.com
          </Typography>
        </Box>
      </Box>
      <Divider />
      <MenuItem 
        component={RouterLink} 
        to="/profile" 
        onClick={handleMenuClose}
      >
        <ListItemIcon>
          <AccountCircleIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Profile</ListItemText>
      </MenuItem>
      <MenuItem 
        component={RouterLink} 
        to="/settings" 
        onClick={handleMenuClose}
      >
        <ListItemIcon>
          <SettingsIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Settings</ListItemText>
      </MenuItem>
      <Divider />
      <MenuItem 
        component={RouterLink}
        to="/help"
        onClick={handleMenuClose}
      >
        <ListItemIcon>
          <HelpIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Help</ListItemText>
      </MenuItem>
      <Divider />
      <MenuItem onClick={handleMenuClose}>
        <ListItemIcon>
          <ExitToAppIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>Sign out</ListItemText>
      </MenuItem>
    </Menu>
  );

  const mobileMenuId = 'primary-search-account-menu-mobile';
  const renderMobileMenu = (
    <Menu
      anchorEl={mobileMoreAnchorEl}
      anchorOrigin={{
        vertical: 'top',
        horizontal: 'right',
      }}
      id={mobileMenuId}
      keepMounted
      transformOrigin={{
        vertical: 'top',
        horizontal: 'right',
      }}
      open={isMobileMenuOpen}
      onClose={handleMobileMenuClose}
    >
      <MenuItem 
        component={RouterLink} 
        to="/" 
        onClick={handleMobileMenuClose}
        selected={location.pathname === '/'}
      >
        <ListItemIcon>
          <HomeIcon />
        </ListItemIcon>
        <ListItemText>Home</ListItemText>
      </MenuItem>
      <MenuItem 
        component={RouterLink} 
        to="/upload" 
        onClick={handleMobileMenuClose}
        selected={location.pathname === '/upload'}
      >
        <ListItemIcon>
          <UploadIcon />
        </ListItemIcon>
        <ListItemText>Upload Payslip</ListItemText>
      </MenuItem>
      <MenuItem 
        component={RouterLink} 
        to="/history" 
        onClick={handleMobileMenuClose}
        selected={location.pathname === '/history'}
      >
        <ListItemIcon>
          <BarChartIcon />
        </ListItemIcon>
        <ListItemText>History</ListItemText>
      </MenuItem>
    </Menu>
  );

  return (
    <>
      <Slide appear={false} direction="down" in={!trigger}>
        <StyledAppBar position="fixed" className={trigger ? 'scrolled' : ''}>
          <Container maxWidth="xl">
            <Toolbar disableGutters>
              {/* Logo / Brand */}
              <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}>
                <Box 
                  component={RouterLink} 
                  to="/" 
                  sx={{ 
                    display: 'flex', 
                    alignItems: 'center',
                    textDecoration: 'none',
                    color: 'inherit'
                  }}
                >
                  <BarChartIcon sx={{ display: { xs: 'none', md: 'flex' }, mr: 1, color: 'primary.main' }} />
                  <Typography
                    variant="h6"
                    noWrap
                    component="div"
                    sx={{
                      mr: 2,
                      display: { xs: 'none', md: 'flex' },
                      fontWeight: 700,
                      letterSpacing: '.1rem',
                      color: 'inherit',
                      textDecoration: 'none',
                    }}
                  >
                    PAYSLIP ANALYZER
                  </Typography>
                </Box>

                {/* Desktop Navigation */}
                <Box sx={{ display: { xs: 'none', md: 'flex' }, ml: 4 }}>
                  <NavButton
                    component={RouterLink}
                    to="/"
                    className={location.pathname === '/' ? 'active' : ''}
                    startIcon={<HomeIcon />}
                  >
                    Home
                  </NavButton>
                  <NavButton
                    component={RouterLink}
                    to="/upload"
                    className={location.pathname === '/upload' ? 'active' : ''}
                    startIcon={<UploadIcon />}
                  >
                    Upload
                  </NavButton>
                  <NavButton
                    component={RouterLink}
                    to="/history"
                    className={location.pathname === '/history' ? 'active' : ''}
                    startIcon={<BarChartIcon />}
                  >
                    History
                  </NavButton>
                </Box>
              </Box>

              {/* Mobile menu button */}
              <Box sx={{ display: { xs: 'flex', md: 'none' }, mr: 1 }}>
                <IconButton
                  size="large"
                  aria-label="show more"
                  aria-controls={mobileMenuId}
                  aria-haspopup="true"
                  onClick={handleMobileMenuOpen}
                  color="inherit"
                >
                  <MenuIcon />
                </IconButton>
              </Box>

              {/* Right side buttons */}
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ display: { xs: 'none', md: 'flex' }, mr: 2 }}>
                  <NavButton
                    component={RouterLink}
                    to="/help"
                    className={location.pathname === '/help' ? 'active' : ''}
                  >
                    Help
                  </NavButton>
                </Box>
                
                <Tooltip title="Account settings">
                  <IconButton
                    edge="end"
                    aria-label="account of current user"
                    aria-controls={menuId}
                    aria-haspopup="true"
                    onClick={handleProfileMenuOpen}
                    color="inherit"
                    size="large"
                  >
                    <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main' }}>
                      <AccountCircleIcon />
                    </Avatar>
                  </IconButton>
                </Tooltip>
              </Box>
            </Toolbar>
          </Container>
        </StyledAppBar>
      </Slide>
      
      {/* Add padding to account for fixed AppBar */}
      <Toolbar />
      
      {renderMobileMenu}
      {renderMenu}
    </>
  );
};

export default Navbar;
