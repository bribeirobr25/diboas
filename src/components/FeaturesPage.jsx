import React from 'react';
import BankingFeatures from './categories/features/BankingFeatures';
import InvestingFeatures from './categories/features/InvestingFeatures';
import StrategyFeatures from './categories/features/StrategyFeatures';

const FeaturesPage = ({ type }) => {
  // Map feature types to their corresponding components
  const featureComponents = {
    traditional: BankingFeatures,
    crypto: InvestingFeatures,
    defi: StrategyFeatures
  };

  const FeatureComponent = featureComponents[type];

  // If no valid type provided, show a default features overview
  if (!FeatureComponent) {
    return (
      <div className="features-page">
        <h1>Platform Features</h1>
        <p>Explore our comprehensive features across Banking, Investing, and DeFi Strategies.</p>
        <div className="content-placeholder">
          <p>Please select a specific feature category to learn more.</p>
        </div>
      </div>
    );
  }

  return <FeatureComponent />;
};

export default FeaturesPage;