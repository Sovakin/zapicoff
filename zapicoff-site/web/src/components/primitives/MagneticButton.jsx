import React, { useRef } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion
} from 'motion/react';

const SPRING_CFG = { stiffness: 260, damping: 22, mass: 0.5 };

export const MagneticButton = React.forwardRef(({
  as: Component = 'button',
  strength = 0.35,
  rotateAmount = 4,
  className = '',
  children,
  onMouseLeave,
  ...rest
}, forwardedRef) => {
  const reduced = useReducedMotion();
  const localRef = useRef(null);
  const ref = forwardedRef || localRef;

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, SPRING_CFG);
  const y = useSpring(my, SPRING_CFG);
  const rx = useTransform(y, (v) => (reduced ? 0 : -v * rotateAmount * 0.04));
  const ry = useTransform(x, (v) => (reduced ? 0 :  v * rotateAmount * 0.04));

  const handleMove = (event) => {
    if (reduced) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    mx.set(dx * strength);
    my.set(dy * strength);
  };

  const handleLeave = (event) => {
    mx.set(0);
    my.set(0);
    onMouseLeave?.(event);
  };

  const MotionComponent = motion(Component);

  return (
    <MotionComponent
      ref={ref}
      className={`magnetic ${className}`.trim()}
      style={{ x, y, rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      {...rest}
    >
      <span className="magnetic__inner">{children}</span>
    </MotionComponent>
  );
});

MagneticButton.displayName = 'MagneticButton';
