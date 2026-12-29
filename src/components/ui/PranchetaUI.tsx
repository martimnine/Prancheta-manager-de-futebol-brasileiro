import React, { useId, useState } from 'react';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  InfoBadgeIcon,
} from '../game/PranchetaIcons';

export type PranchetaTone =
  | 'positive'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'club';

export type NarrativeTone = Exclude<PranchetaTone, 'neutral'>;

export type StateButtonVariant =
  | 'primary'
  | 'action'
  | 'match'
  | 'ghost'
  | 'danger';

export type StateButtonSize = 'sm' | 'md';

function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

const TONE_ACCENT_COLOR: Record<PranchetaTone, string> = {
  positive: 'var(--color-success, #22C55E)',
  warning: 'var(--color-warning, #FFC53D)',
  danger: 'var(--color-loss, #F87171)',
  info: 'var(--color-info, #6CC4F5)',
  neutral: 'var(--color-text-secondary, #8FA4BE)',
  club: 'var(--club-primary, #10B981)',
};

const PILL_TONE_CLASSES: Record<PranchetaTone, string> = {
  positive: 'p-state-success',
  warning: 'p-state-warning',
  danger: 'p-state-error',
  info: 'bg-[color-mix(in_srgb,var(--color-info,#6CC4F5)_12%,var(--surface-panel,#0B1526))] border-[color-mix(in_srgb,var(--color-info,#6CC4F5)_34%,transparent)] text-[var(--color-info,#6CC4F5)]',
  neutral:
    'bg-[color-mix(in_srgb,var(--surface-elevated,#152542)_72%,transparent)] border-[var(--border-calm,rgba(255,255,255,0.07))] text-[var(--color-text-secondary)]',
  club: 'bg-[color-mix(in_srgb,var(--club-primary,#10B981)_14%,var(--surface-panel,#0B1526))] border-[color-mix(in_srgb,var(--club-primary,#10B981)_40%,transparent)] text-[var(--color-text-primary)]',
};

/* ============================================================================
   1. StatusPill — Pílula compacta de status (tabular-nums)
   ============================================================================ */

export interface StatusPillProps {
  children: React.ReactNode;
  tone?: PranchetaTone;
  size?: 'xs' | 'sm';
  dot?: boolean;
  className?: string;
  title?: string;
}

export function StatusPill({
  children,
  tone = 'neutral',
  size = 'xs',
  dot = false,
  className,
  title,
}: StatusPillProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold tabular-nums leading-none whitespace-nowrap',
        size === 'xs'
          ? 'px-2 py-0.5 text-[10px] tracking-[0.04em]'
          : 'px-2.5 py-1 text-[11px] tracking-[0.03em]',
        PILL_TONE_CLASSES[tone],
        className
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: TONE_ACCENT_COLOR[tone] }}
        />
      )}
      {children}
    </span>
  );
}

/* ============================================================================
   2. StateButton — Botão unificado com os 6 estados obrigatórios
   ============================================================================ */

export interface StateButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  variant?: StateButtonVariant;
  size?: StateButtonSize;
  selected?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const BUTTON_VARIANT_CLASSES: Record<StateButtonVariant, string> = {
  primary:
    'border text-[var(--color-text-primary)] bg-[color-mix(in_srgb,var(--club-primary,#10B981)_18%,var(--surface-elevated,#152542))] border-[color-mix(in_srgb,var(--club-primary,#10B981)_50%,var(--border-calm,rgba(255,255,255,0.07)))] hover:bg-[color-mix(in_srgb,var(--club-primary,#10B981)_26%,var(--surface-elevated,#152542))]',
  action: 'btn-action border border-transparent font-bold',
  match: 'btn-confirm border border-white/15 font-bold',
  ghost:
    'border border-[var(--border-calm,rgba(255,255,255,0.07))] bg-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[color-mix(in_srgb,var(--surface-elevated,#152542)_65%,transparent)]',
  danger: 'btn-danger border border-white/10 font-semibold',
};

const BUTTON_SIZE_CLASSES: Record<StateButtonSize, string> = {
  sm: 'min-h-[34px] px-2.5 py-1.5 text-xs gap-1.5',
  md: 'min-h-[40px] px-3.5 py-2 text-xs sm:text-sm gap-2',
};

export function StateButton({
  variant = 'primary',
  size = 'md',
  selected = false,
  disabled = false,
  disabledReason,
  icon,
  rightIcon,
  fullWidth = false,
  className,
  title,
  type = 'button',
  children,
  onClick,
  ...rest
}: StateButtonProps) {
  const resolvedTitle = disabled && disabledReason ? disabledReason : title;

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={disabled ? 'true' : undefined}
      aria-pressed={selected ? 'true' : undefined}
      title={resolvedTitle}
      onClick={disabled ? undefined : onClick}
      className={cn(
        'p-interactive focus-ring inline-flex items-center justify-center rounded-[var(--radius-control,9px)] font-semibold leading-tight tabular-nums select-none',
        BUTTON_SIZE_CLASSES[size],
        BUTTON_VARIANT_CLASSES[variant],
        selected && 'p-selected text-[var(--color-text-primary)]',
        disabled && 'p-disabled',
        fullWidth && 'w-full',
        className
      )}
      {...rest}
    >
      {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
      <span className="truncate">{children}</span>
      {rightIcon && (
        <span className="inline-flex shrink-0 items-center">{rightIcon}</span>
      )}
    </button>
  );
}

/* ============================================================================
   3. SubTabStrip — Sub-abas horizontais no padrão editorial limpo
   ============================================================================ */

export interface SubTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number | string;
  icon?: React.ReactNode;
  disabled?: boolean;
  disabledReason?: string;
}

export interface SubTabStripProps<T extends string> {
  items: ReadonlyArray<SubTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function SubTabStrip<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel = 'Navegação da seção',
  rightSlot,
  className,
}: SubTabStripProps<T>) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 border-b border-[var(--border-calm,rgba(255,255,255,0.07))]',
        className
      )}
    >
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:gap-2"
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          const isDisabled = Boolean(item.disabled);
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-disabled={isDisabled ? 'true' : undefined}
              disabled={isDisabled}
              title={isDisabled ? item.disabledReason : undefined}
              onClick={() => {
                if (!isDisabled && item.id !== activeId) {
                  onChange(item.id);
                }
              }}
              className={cn(
                'focus-ring relative inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-xs sm:px-3 sm:text-[13px] transition-colors duration-150',
                isActive
                  ? 'font-bold text-[var(--color-text-primary)]'
                  : 'font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
                isDisabled && 'p-disabled'
              )}
            >
              {item.icon && (
                <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center opacity-85">
                  {item.icon}
                </span>
              )}
              <span>{item.label}</span>
              {item.count !== undefined && (
                <span
                  className={cn(
                    'inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none',
                    isActive
                      ? 'bg-[color-mix(in_srgb,var(--club-primary,#10B981)_20%,transparent)] text-[var(--color-text-primary)]'
                      : 'bg-white/[0.06] text-[var(--color-text-secondary)]'
                  )}
                >
                  {item.count}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1.5 bottom-0 h-[2px] rounded-full"
                  style={{ backgroundColor: 'var(--club-primary, #10B981)' }}
                />
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="shrink-0 pb-1">{rightSlot}</div>}
    </div>
  );
}

/* ============================================================================
   4. SectionHeader — Cabeçalho editorial enxuto (nunca banner redundante)
   ============================================================================ */

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  story?: string;
  eyebrow?: string;
  badge?: React.ReactNode;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  story,
  eyebrow,
  badge,
  rightSlot,
  className,
}: SectionHeaderProps) {
  const line = story ?? subtitle;

  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5',
        className
      )}
    >
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">
            {eyebrow}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold leading-tight tracking-[0.01em] text-[var(--color-text-primary)] sm:text-2xl">
            {title}
          </h2>
          {badge}
        </div>
        {line && (
          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--color-text-secondary)] sm:text-[13px]">
            {line}
          </p>
        )}
      </div>
      {rightSlot && (
        <div className="flex shrink-0 items-center gap-2">{rightSlot}</div>
      )}
    </div>
  );
}

/* ============================================================================
   5. NarrativeBanner — Faixa editorial de contexto ("Dados -> História")
   ============================================================================ */

export interface NarrativeBannerAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  disabledReason?: string;
}

export interface NarrativeBannerProps {
  tone?: NarrativeTone;
  eyebrow?: string;
  headline: string;
  detail?: string;
  action?: NarrativeBannerAction | React.ReactNode;
  className?: string;
}

function isBannerActionObject(
  value: NarrativeBannerAction | React.ReactNode
): value is NarrativeBannerAction {
  return (
    typeof value === 'object' &&
    value !== null &&
    !React.isValidElement(value) &&
    'label' in value &&
    'onClick' in value &&
    typeof (value as NarrativeBannerAction).label === 'string' &&
    typeof (value as NarrativeBannerAction).onClick === 'function'
  );
}

export function NarrativeBanner({
  tone = 'club',
  eyebrow,
  headline,
  detail,
  action,
  className,
}: NarrativeBannerProps) {
  const accentColor = TONE_ACCENT_COLOR[tone];

  return (
    <div
      className={cn(
        'p-surface relative flex flex-wrap items-center justify-between gap-2.5 overflow-hidden px-3.5 py-2.5 sm:px-4 sm:py-3',
        className
      )}
      style={{
        borderLeftWidth: '2px',
        borderLeftColor: accentColor,
        backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${accentColor} 9%, transparent) 0%, transparent 48%)`,
      }}
    >
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <p
            className="text-[10px] font-semibold uppercase tracking-[0.12em]"
            style={{ color: accentColor }}
          >
            {eyebrow}
          </p>
        )}
        <p className="text-xs font-semibold leading-snug text-[var(--color-text-primary)] sm:text-[13px]">
          {headline}
        </p>
        {detail && (
          <p className="mt-0.5 text-[11px] leading-snug text-[var(--color-text-secondary)] sm:text-xs">
            {detail}
          </p>
        )}
      </div>

      {action && (
        <div className="shrink-0">
          {isBannerActionObject(action) ? (
            <StateButton
              variant="ghost"
              size="sm"
              disabled={action.disabled}
              disabledReason={action.disabledReason}
              onClick={action.onClick}
              rightIcon={<ChevronRightIcon className="h-3.5 w-3.5" />}
            >
              {action.label}
            </StateButton>
          ) : (
            action
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   6. StoryKpiCard — Indicador compacto com história (Zero Número Órfão)
   ============================================================================ */

export interface StoryKpiCardProps {
  label: string;
  value: string | number;
  story: string;
  badge?: React.ReactNode;
  delta?: string;
  tone?: PranchetaTone;
  onClick?: () => void;
  ctaLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  className?: string;
}

export function StoryKpiCard({
  label,
  value,
  story,
  badge,
  delta,
  tone = 'neutral',
  onClick,
  ctaLabel,
  selected = false,
  disabled = false,
  disabledReason,
  className,
}: StoryKpiCardProps) {
  const isClickable = Boolean(onClick);
  const accentColor = TONE_ACCENT_COLOR[tone];

  const innerContent = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[10px] font-semibold uppercase tracking-[0.11em] text-[var(--color-text-secondary)]">
          {label}
        </span>
        {badge}
      </div>

      <div className="mt-1 flex items-baseline gap-2">
        <span
          className="font-display text-2xl font-bold leading-none tabular-nums sm:text-[28px]"
          style={{
            color:
              tone === 'neutral'
                ? 'var(--color-text-primary)'
                : accentColor,
          }}
        >
          {value}
        </span>
        {delta && (
          <span
            className="p-delta-pop text-[11px] font-semibold tabular-nums"
            style={{ color: accentColor }}
          >
            {delta}
          </span>
        )}
      </div>

      <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--color-text-secondary)] sm:text-xs">
        {disabled && disabledReason ? disabledReason : story}
      </p>

      {ctaLabel && !disabled && (
        <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-text-primary)] opacity-85 group-hover:opacity-100">
          <span>{ctaLabel}</span>
          <ChevronRightIcon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </span>
      )}
    </>
  );

  const sharedClasses = cn(
    'p-surface group flex flex-col justify-between p-3 text-left sm:p-3.5',
    isClickable && !disabled && 'p-interactive',
    selected && 'p-selected',
    disabled && 'p-disabled',
    className
  );

  if (isClickable) {
    return (
      <button
        type="button"
        disabled={disabled}
        aria-disabled={disabled ? 'true' : undefined}
        aria-pressed={selected ? 'true' : undefined}
        title={disabled ? disabledReason : undefined}
        onClick={disabled ? undefined : onClick}
        className={cn(sharedClasses, 'w-full')}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <article
      aria-disabled={disabled ? 'true' : undefined}
      title={disabled ? disabledReason : undefined}
      className={sharedClasses}
    >
      {innerContent}
    </article>
  );
}

/* ============================================================================
   7. EmptyStateCard — Estado vazio editorial limpo
   ============================================================================ */

export interface EmptyStateCardProps {
  title: string;
  description: string;
  eyebrow?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: StateButtonVariant;
  className?: string;
}

export function EmptyStateCard({
  title,
  description,
  eyebrow,
  icon,
  actionLabel,
  onAction,
  actionVariant = 'primary',
  className,
}: EmptyStateCardProps) {
  return (
    <div
      className={cn(
        'p-surface flex flex-col items-center justify-center px-5 py-7 text-center sm:px-6 sm:py-9',
        className
      )}
    >
      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-calm,rgba(255,255,255,0.07))] bg-[var(--surface-elevated,#152542)] text-[var(--color-text-secondary)]">
        {icon ?? <InfoBadgeIcon className="h-5 w-5" />}
      </div>
      {eyebrow && (
        <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">
          {eyebrow}
        </p>
      )}
      <h3 className="font-display text-lg font-bold text-[var(--color-text-primary)] sm:text-xl">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--color-text-secondary)] sm:text-[13px]">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <StateButton variant={actionVariant} size="sm" onClick={onAction}>
            {actionLabel}
          </StateButton>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   8. DeepAnalysisSection e DepthLayerToggle — Arquitetura de 3 Camadas
      Camada 1 (Entendimento 3s) -> Camada 2 (Decisão) -> Camada 3 (Análise)
   ============================================================================ */

export interface DepthLayerToggleProps {
  open: boolean;
  onToggle: () => void;
  label?: string;
  count?: number | string;
  disabled?: boolean;
  disabledReason?: string;
  controlsId?: string;
  className?: string;
}

export function DepthLayerToggle({
  open,
  onToggle,
  label = 'Análise detalhada',
  count,
  disabled = false,
  disabledReason,
  controlsId,
  className,
}: DepthLayerToggleProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={open}
      aria-controls={controlsId}
      aria-disabled={disabled ? 'true' : undefined}
      title={disabled ? disabledReason : undefined}
      onClick={disabled ? undefined : onToggle}
      className={cn(
        'p-interactive focus-ring inline-flex min-h-[34px] items-center gap-2 rounded-[var(--radius-control,9px)] border border-[var(--border-calm,rgba(255,255,255,0.07))] bg-[var(--surface-panel,#0B1526)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] tabular-nums',
        open && 'p-selected',
        disabled && 'p-disabled',
        className
      )}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: 'var(--club-primary, #10B981)' }}
      />
      <span>{label}</span>
      {count !== undefined && (
        <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none text-[var(--color-text-secondary)]">
          {count}
        </span>
      )}
      <ChevronDownIcon
        className={cn(
          'h-3.5 w-3.5 text-[var(--color-text-secondary)] transition-transform duration-150',
          open && 'rotate-180'
        )}
      />
    </button>
  );
}

export interface DeepAnalysisSectionProps {
  title?: string;
  summary?: string;
  count?: number | string;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  disabledReason?: string;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function DeepAnalysisSection({
  title = 'Análise detalhada',
  summary,
  count,
  badge,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  disabled = false,
  disabledReason,
  children,
  className,
  contentClassName,
}: DeepAnalysisSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const contentId = useId();

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const handleToggle = () => {
    if (disabled) return;
    const next = !isOpen;
    if (!isControlled) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  return (
    <section className={cn('p-surface overflow-hidden', className)}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={isOpen}
        aria-controls={contentId}
        aria-disabled={disabled ? 'true' : undefined}
        title={disabled ? disabledReason : undefined}
        onClick={handleToggle}
        className={cn(
          'p-interactive focus-ring flex min-h-[42px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left sm:px-4',
          isOpen && 'bg-[color-mix(in_srgb,var(--club-primary,#10B981)_8%,var(--surface-panel,#0B1526))]',
          disabled && 'p-disabled'
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
          <span
            aria-hidden="true"
            className="h-3.5 w-[2px] shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--club-primary, #10B981)' }}
          />
          <span className="text-xs font-semibold text-[var(--color-text-primary)] sm:text-[13px]">
            {title}
          </span>
          {count !== undefined && (
            <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none text-[var(--color-text-secondary)]">
              {count}
            </span>
          )}
          {badge}
          {summary && (
            <span className="hidden truncate text-[11px] text-[var(--color-text-secondary)] sm:inline">
              {summary}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-[var(--color-text-secondary)]">
          <span className="hidden sm:inline">
            {isOpen ? 'Ocultar' : 'Abrir'}
          </span>
          <ChevronDownIcon
            className={cn(
              'h-4 w-4 transition-transform duration-150',
              isOpen && 'rotate-180'
            )}
          />
        </div>
      </button>

      {isOpen && (
        <div
          id={contentId}
          className={cn(
            'p-depth-reveal border-t border-[var(--border-calm,rgba(255,255,255,0.07))] px-3.5 py-3 sm:px-4 sm:py-3.5',
            contentClassName
          )}
        >
          {children}
        </div>
      )}
    </section>
  );
}
