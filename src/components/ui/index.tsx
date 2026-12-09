/**
 * shadcn/ui-style primitives (copied-in source, built on Radix), themed with our CSS variables.
 */
import * as React from 'react';
import { Dialog as D, Switch as S, Tabs as T, Tooltip as Tip, DropdownMenu as DM, Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';

/* ------------------------------------------------------------------ Button */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[color,background-color,border-color,opacity,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-accent text-accent-foreground hover:opacity-90',
        secondary: 'bg-muted text-foreground hover:bg-border',
        outline: 'border border-border bg-card hover:bg-muted',
        ghost: 'hover:bg-muted text-foreground',
        danger: 'bg-danger text-white hover:opacity-90',
        link: 'text-accent underline-offset-4 hover:underline px-0',
      },
      size: {
        sm: 'h-8 px-3 text-[13px]',
        md: 'h-10 px-4',
        lg: 'h-12 px-6 text-base',
        icon: 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = 'Button';

/* -------------------------------------------------------------------- Card */
export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-border bg-card text-card-foreground', className)} {...p} />;
}
export function CardHeader({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-start justify-between gap-3 p-5 pb-3', className)} {...p} />;
}
export function CardTitle({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn('text-[15px] font-semibold tracking-tight', className)} {...p} />;
}
export function CardDescription({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-sm text-muted-foreground', className)} {...p} />;
}
export function CardContent({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 pt-0', className)} {...p} />;
}

/* ------------------------------------------------------------------- Badge */
export function Badge({ className, tone = 'muted', ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: 'muted' | 'accent' | 'danger' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular',
        tone === 'muted' && 'bg-muted text-muted-foreground',
        tone === 'accent' && 'bg-accent-soft text-accent-soft-foreground',
        tone === 'danger' && 'bg-danger-soft text-danger',
        className,
      )}
      {...p}
    />
  );
}

/* ------------------------------------------------------------------- Input */
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-10 w-full rounded-xl border border-input bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring',
      className,
    )}
    {...p}
  />
));
Input.displayName = 'Input';

export function NativeSelect({ className, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-10 rounded-xl border border-input bg-card px-3 pr-8 text-sm focus-visible:outline-2 focus-visible:outline-ring cursor-pointer',
        className,
      )}
      {...p}
    />
  );
}

/* ------------------------------------------------------------------ Switch */
export function Switch({ className, onCheckedChange, ...p }: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      onCheckedChange={(checked) => {
        navigator.vibrate?.(8);
        onCheckedChange?.(checked);
      }}
      className={cn(
        'group peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors data-[state=checked]:bg-accent data-[state=unchecked]:bg-input focus-visible:outline-2 focus-visible:outline-ring',
        className,
      )}
      {...p}
    >
      {/* The thumb stretches while pressed and springs into place. */}
      <S.Thumb className="pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm transition-[translate,width] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active:w-6 data-[state=checked]:translate-x-5 data-[state=checked]:group-active:translate-x-4 data-[state=unchecked]:translate-x-0" />
    </S.Root>
  );
}

/* ----------------------------------------------------------------- Tooltip */
export const TooltipProvider = Tip.Provider;
export function Tooltip({ content, children, side = 'top' }: { content: React.ReactNode; children: React.ReactNode; side?: 'top' | 'right' | 'bottom' | 'left' }) {
  return (
    <Tip.Root>
      <Tip.Trigger asChild>{children}</Tip.Trigger>
      <Tip.Portal>
        <Tip.Content
          side={side}
          sideOffset={6}
          className="z-50 max-w-xs origin-(--radix-tooltip-content-transform-origin) animate-pop rounded-lg bg-foreground px-2.5 py-1.5 text-xs text-background shadow-md"
        >
          {content}
        </Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  );
}

/* ------------------------------------------------------------------ Dialog */
export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;
export function DialogContent({
  className,
  children,
  title,
  description,
  hideTitle,
  ...p
}: React.ComponentProps<typeof D.Content> & { title: string; description?: string; hideTitle?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-fade bg-[var(--overlay)] backdrop-blur-[2px]" />
      <D.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 max-h-[90dvh] animate-pop w-[min(92vw,560px)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-2xl border border-border bg-card p-6 shadow-xl focus:outline-none',
          className,
        )}
        {...p}
      >
        <D.Title className={cn('text-lg font-semibold tracking-tight', hideTitle && 'sr-only')}>{title}</D.Title>
        {description ? (
          <D.Description className={cn('mt-1 text-sm text-muted-foreground', hideTitle && 'sr-only')}>{description}</D.Description>
        ) : (
          <D.Description className="sr-only">{title}</D.Description>
        )}
        {children}
        <D.Close className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-muted" aria-label="Close">
          <X className="size-4" />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}

/** Slide-in drawer (mobile navigation). */
export function SheetContent({ children, title, side = 'left' }: { children: React.ReactNode; title: string; side?: 'left' | 'bottom' }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-fade bg-[var(--overlay)]" />
      <D.Content
        className={cn(
          'fixed z-50 flex flex-col bg-sidebar shadow-xl focus:outline-none',
          side === 'left' ? 'inset-y-0 left-0 w-[min(86vw,320px)] animate-slide-left border-r border-border' : 'inset-x-0 bottom-0 max-h-[85dvh] animate-slide-up rounded-t-2xl border-t border-border',
        )}
      >
        <D.Title className="sr-only">{title}</D.Title>
        <D.Description className="sr-only">{title}</D.Description>
        {children}
      </D.Content>
    </D.Portal>
  );
}

/* -------------------------------------------------------------------- Tabs */
export const Tabs = T.Root;
export function TabsList({ className, ...p }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn('inline-flex h-10 items-center gap-1 rounded-xl bg-muted p-1', className)} {...p} />;
}
export function TabsTrigger({ className, ...p }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        'inline-flex h-8 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm cursor-pointer',
        className,
      )}
      {...p}
    />
  );
}
export const TabsContent = T.Content;

/* ------------------------------------------------------------ DropdownMenu */
export const DropdownMenu = DM.Root;
export const DropdownMenuTrigger = DM.Trigger;
export function DropdownMenuContent({ className, ...p }: React.ComponentProps<typeof DM.Content>) {
  return (
    <DM.Portal>
      <DM.Content
        sideOffset={6}
        align="end"
        className={cn('z-50 min-w-44 origin-(--radix-dropdown-menu-content-transform-origin) animate-pop rounded-xl border border-border bg-card p-1 shadow-lg', className)}
        {...p}
      />
    </DM.Portal>
  );
}
export function DropdownMenuItem({ className, ...p }: React.ComponentProps<typeof DM.Item>) {
  return (
    <DM.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted [&_svg]:size-4',
        className,
      )}
      {...p}
    />
  );
}
export const DropdownMenuSeparator = () => <DM.Separator className="my-1 h-px bg-border" />;

/* --------------------------------------------------------- SegmentedToggle */
/** Small two-or-more-way switch, e.g. Grid / 3D. */
export function SegmentedToggle<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors', value === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Skeleton */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-xl', className)} aria-hidden />;
}
