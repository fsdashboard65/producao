
export class Rolagem {
    static instancia = null;

    static iniciar() {
        const reduzirMovimento = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches;

        if (reduzirMovimento || !window.Lenis) {
            return;
        }

        this.instancia = new window.Lenis({
            autoRaf: true,
            lerp: 0.09,
            smoothWheel: true
        });
    }
}



