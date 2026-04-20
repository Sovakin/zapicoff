import React from 'react';

import { MagneticButton } from './MagneticButton';

const variantClass = {
  primary: 'btn btn--primary',
  secondary: 'btn btn--secondary',
  ghost: 'btn btn--ghost',
  danger: 'btn btn--danger',
  mod: 'btn btn--mod'
};

const sizeClass = {
  sm: 'btn--sm',
  md: '',
  lg: 'btn--lg'
};

export const Button = React.forwardRef(({
  variant = 'primary',
  size = 'md',
  block = false,
  as,
  magnetic = false,
  type = 'button',
  className = '',
  children,
  ...rest
}, ref) => {
  const classes = [
    variantClass[variant] || variantClass.primary,
    sizeClass[size],
    block ? 'btn--block' : '',
    className
  ].filter(Boolean).join(' ');

  if (magnetic) {
    return (
      <MagneticButton
        ref={ref}
        as={as || 'button'}
        className={classes}
        type={as ? undefined : type}
        {...rest}
      >
        {children}
      </MagneticButton>
    );
  }

  const Component = as || 'button';
  const nativeProps = Component === 'button' ? { type } : {};
  return (
    <Component ref={ref} className={classes} {...nativeProps} {...rest}>
      {children}
    </Component>
  );
});

Button.displayName = 'Button';
