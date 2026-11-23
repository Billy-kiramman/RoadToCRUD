import type { PaginaDTO } from "../models/factura.dto.js";


export function renderPaginador(
    nav: HTMLElement,
    pagina: number,
    totalPaginas: number,
    alCambiar: (pagina: number) => void
): void {
    nav.replaceChildren();
    if (totalPaginas <= 1) return;

    const boton = (texto: string, destino: number, deshabilitado: boolean, actual = false): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = texto;
        b.className = actual ? "pagina-actual" : "secundario";
        b.disabled = deshabilitado;
        if (actual) b.setAttribute("aria-current", "page");
        b.addEventListener("click", () => alCambiar(destino));
        return b;
    };

    nav.append(boton("« Anterior", pagina - 1, pagina === 0));

    const desde = Math.max(0, pagina - 2);
    const hasta = Math.min(totalPaginas - 1, pagina + 2);
    for (let i = desde; i <= hasta; i++) {
        nav.append(boton(String(i + 1), i, false, i === pagina));
    }

    nav.append(boton("Siguiente »", pagina + 1, pagina >= totalPaginas - 1));
}

export interface ConfigSelector<T> {
    dialog: HTMLDialogElement;
    formBusqueda: HTMLFormElement;
    inputTexto: HTMLInputElement;
    tbody: HTMLTableSectionElement;
    paginador: HTMLElement;
    columnas: number;                         
    cerrarAlElegir?: boolean;                 
    textoBoton?: string;                      
    buscar: (texto: string, pagina: number) => Promise<PaginaDTO<T>>;
    celdas: (item: T) => string[];            
    alElegir: (item: T) => void;
    habilitado?: (item: T) => boolean;        
tituloDeshabilitado?: string;
}


export class SelectorModal<T> {
    private texto = "";

    constructor(private readonly cfg: ConfigSelector<T>) {
        cfg.formBusqueda.addEventListener("submit", (e) => {
            e.preventDefault();
            this.texto = cfg.inputTexto.value.trim();
            void this.cargar(0);
        });
    }

    
    abrir(): void {
        this.texto = "";
        this.cfg.inputTexto.value = "";
        this.cfg.dialog.showModal();
        this.cfg.inputTexto.focus();
        void this.cargar(0);
    }

    
    recargar(): void {
        void this.cargar(0);
    }

    private mensaje(texto: string): void {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = this.cfg.columnas;
        td.textContent = texto;
        tr.appendChild(td);
        this.cfg.tbody.replaceChildren(tr);
    }

    private async cargar(pagina: number): Promise<void> {
        const cerrar = this.cfg.cerrarAlElegir ?? true;
        const textoBoton = this.cfg.textoBoton ?? "Elegir";

        this.mensaje("Buscando...");
        try {
            const res = await this.cfg.buscar(this.texto, pagina);
            this.cfg.tbody.replaceChildren();

            if (res.contenido.length === 0) {
                this.mensaje("Sin resultados");
                renderPaginador(this.cfg.paginador, 0, 0, () => undefined);
                return;
            }

            res.contenido.forEach((item) => {
                const tr = document.createElement("tr");
                this.cfg.celdas(item).forEach((texto, i, todas) => {
                    const td = document.createElement("td");
                    td.textContent = texto;   
                    if (i === todas.length - 1) td.classList.add("num");
                    tr.appendChild(td);
                });

                const btn = document.createElement("button");
                btn.type = "button";
                btn.textContent = textoBoton;
                if (this.cfg.habilitado && !this.cfg.habilitado(item)) {
                    btn.disabled = true;
                    btn.title = this.cfg.tituloDeshabilitado ?? "";
}
                btn.addEventListener("click", () => {
                    if (cerrar) {
                        this.cfg.dialog.close();
                        this.cfg.alElegir(item);
                        return;
                    }
                    this.cfg.alElegir(item);
                    btn.textContent = "✓ Agregado";
                    window.setTimeout(() => { btn.textContent = textoBoton; }, 900);
                });
                const tdAccion = document.createElement("td");
                tdAccion.appendChild(btn);
                tr.appendChild(tdAccion);

                this.cfg.tbody.appendChild(tr);
            });

            renderPaginador(this.cfg.paginador, res.pagina, res.totalPaginas, (p) => void this.cargar(p));
        } catch (error) {
            this.mensaje(error instanceof Error ? error.message : "Error desconocido");
        }
    }
}