import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] active:duration-75 cursor-pointer disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*="size-"])]:size-4 shrink-0 [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  {
    variants: {
      variant: {
        default: 'bg-genz-cta text-white hover:bg-genz-cta-hover',
        destructive: 'bg-destructive text-destructive-foreground hover:opacity-90',
        outline:
          'border border-genz-border-subtle bg-genz-surface text-genz-dark-text hover:border-genz-border-lavender hover:bg-genz-stone hover:text-genz-accent',
        secondary:
          'bg-genz-stone text-genz-dark-text hover:border-genz-border-lavender border border-transparent hover:bg-accent',
        ghost: 'text-genz-body-secondary hover:bg-accent hover:text-genz-accent',
        link: 'text-genz-accent underline-offset-4 hover:text-genz-accent-hover hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-full px-3.5 text-xs',
        lg: 'h-11 rounded-full px-6 text-sm font-semibold',
        icon: 'size-9',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="button"
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { buttonVariants };
