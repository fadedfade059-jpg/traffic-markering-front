import React from 'react';
import { Navigate } from 'react-router-dom';
import apiClient from '../../apiClient';
import { useSession } from '../../shared/session';
import { pendingPromo, promoDestination } from '../../shared/promo.mjs';
import CreatorHome from './CreatorHome';
import CustomerHome from './CustomerHome';
import GenericHome from './GenericHome';

const AppHome = () => {
  const { user, hasTab } = useSession();
  const target = pendingPromo() && promoDestination(user?.role, hasTab);
  if (target) return <Navigate to={target} replace />;
  const role = apiClient.getJwtMetadata()?.role;
  if (role === 'CREATOR') return <CreatorHome />;
  if (role === 'CUSTOMER') return <CustomerHome />;
  return <GenericHome />;
};

export default AppHome;
