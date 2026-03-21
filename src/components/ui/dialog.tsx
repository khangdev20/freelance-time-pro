'use client';

import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import * as React from 'react';

interface DialogProps {
	open: boolean;
	onOpenChange?: (open: boolean) => void;
	children: React.ReactNode;
}

function Dialog({ open, onOpenChange, children }: DialogProps) {
	React.useEffect(() => {
		if (open) {
			document.body.style.overflow = 'hidden';
		} else {
			document.body.style.overflow = '';
		}
		return () => {
			document.body.style.overflow = '';
		};
	}, [open]);

	React.useEffect(() => {
		if (!open) return;
		const handleKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				// Only dismiss if the consumer explicitly allows it via onOpenChange
				if (onOpenChange) onOpenChange(false);
			}
		};
		document.addEventListener('keydown', handleKey, true); // capture phase
		return () => document.removeEventListener('keydown', handleKey, true);
	}, [open, onOpenChange]);

	if (!open) return null;

	return <>{children}</>;
}

const DialogOverlay = React.forwardRef<
	HTMLDivElement,
	React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
	<div
		ref={ref}
		className={cn(
			'fixed inset-0 z-50 bg-black/60 backdrop-blur-sm',
			'animate-[fade-in_200ms_ease-out]',
			className,
		)}
		{...props}
	/>
));
DialogOverlay.displayName = 'DialogOverlay';

const DialogContent = React.forwardRef<
	HTMLDivElement,
	React.HTMLAttributes<HTMLDivElement> & {
		onClose?: () => void;
		showClose?: boolean;
		overlayClassName?: string;
	}
>(
	(
		{
			className,
			children,
			onClose,
			showClose = true,
			overlayClassName,
			...props
		},
		ref,
	) => (
		<div className="fixed inset-0 z-50 flex items-center justify-center">
			<DialogOverlay className={overlayClassName} onClick={onClose} />
			<div
				ref={ref}
				className={cn(
					'relative z-50 w-full max-w-lg mx-4',
					'rounded-2xl border border-border bg-card text-card-foreground shadow-2xl',
					'animate-[zoom-in_200ms_ease-out]',
					className,
				)}
				{...props}
			>
				{showClose && onClose && (
					<button
						onClick={onClose}
						className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
					>
						<X className="h-4 w-4" />
						<span className="sr-only">Close</span>
					</button>
				)}
				{children}
			</div>
		</div>
	),
);
DialogContent.displayName = 'DialogContent';

const DialogHeader = React.forwardRef<
	HTMLDivElement,
	React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
	<div
		ref={ref}
		className={cn('border-b border-border p-6', className)}
		{...props}
	/>
));
DialogHeader.displayName = 'DialogHeader';

const DialogTitle = React.forwardRef<
	HTMLHeadingElement,
	React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
	<h2
		ref={ref}
		className={cn(
			'text-lg font-semibold leading-none tracking-tight',
			className,
		)}
		{...props}
	/>
));
DialogTitle.displayName = 'DialogTitle';

const DialogDescription = React.forwardRef<
	HTMLParagraphElement,
	React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
	<p
		ref={ref}
		className={cn('text-sm text-muted-foreground mt-1.5', className)}
		{...props}
	/>
));
DialogDescription.displayName = 'DialogDescription';

const DialogBody = React.forwardRef<
	HTMLDivElement,
	React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
	<div ref={ref} className={cn('p-6', className)} {...props} />
));
DialogBody.displayName = 'DialogBody';

const DialogFooter = React.forwardRef<
	HTMLDivElement,
	React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
	<div
		ref={ref}
		className={cn('border-t border-border p-6', className)}
		{...props}
	/>
));
DialogFooter.displayName = 'DialogFooter';

export {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogOverlay,
	DialogTitle,
};
