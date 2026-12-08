import type { ReactNode } from 'react'

interface ContainerProps {
    children: ReactNode
    className?: string
    /** false when the content already brings its own horizontal padding (mobile edge-to-edge rails). */
    padded?: boolean
}

/**
 * The content column shared by the navbar, the footer, PageShell and the Home
 * sections: same max width and gutters, so every left edge lines up with the
 * RITUAL logo on wide screens. Sections keep their background full-bleed and
 * wrap their content in this.
 */
export function Container({ children, className = '', padded = true }: ContainerProps) {
    return <div className={`max-w-7xl mx-auto w-full ${padded ? 'px-6 md:px-8' : 'md:px-8'} ${className}`.trim()}>{children}</div>
}
