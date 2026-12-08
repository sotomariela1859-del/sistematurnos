import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";

import {
    getFirestore,
    collection,
    addDoc,
    deleteDoc,
    doc,
    updateDoc,
    getDoc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

import {
    getAuth,
    signInAnonymously
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

// CONFIGURACIÓN FIREBASE
const firebaseConfig = {
    apiKey: "AIzaSyA5naW-H7ke1CK0hjFh-bdGBTKGzwDaEP0",
    authDomain: "sistemadeturnos-2d066.firebaseapp.com",
    projectId: "sistemadeturnos-2d066",
    storageBucket: "sistemadeturnos-2d066.firebasestorage.app",
    messagingSenderId: "520360865923",
    appId: "1:520360865923:web:0d19e271195a5a30536bb6"
};

// INICIAR SERVICIOS
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const { createApp } = Vue;

createApp({
    data() {
        return {
            alumnos: [],
            asistencias: [],
            nombre: "",
            grupo: "",
            alumnoSeleccionado: "",
            mensaje: "",
            estadoSincronizacion: "Conectando con Firebase...",
            errorSincronizacion: false,
            scanner: null,
            iniciandoEscaner: false,
            cargando: false,
            cancelarAlumnos: null,
            cancelarAsistencias: null
        };
    },

    async mounted() {
        await this.conectarFirebase();
    },

    beforeUnmount() {
        if (this.cancelarAlumnos) {
            this.cancelarAlumnos();
        }

        if (this.cancelarAsistencias) {
            this.cancelarAsistencias();
        }

        this.detenerEscaner();
    },

    methods: {

        // CONECTAR CON FIREBASE
        async conectarFirebase() {
            try {
                this.estadoSincronizacion = "Conectando con Firebase...";

                await signInAnonymously(auth);

                this.escucharAlumnos();
                this.escucharAsistencias();

                this.estadoSincronizacion = "Conectado a Firebase";
                this.errorSincronizacion = false;

            } catch (error) {
                console.error(error);

                this.estadoSincronizacion = "Error de conexión";
                this.errorSincronizacion = true;
                this.mensaje = error.message;
            }
        },

        // ESCUCHAR ALUMNOS EN TIEMPO REAL
        escucharAlumnos() {
            this.cancelarAlumnos = onSnapshot(
                collection(db, "alumnos"),

                snapshot => {
                    this.alumnos = snapshot.docs.map(documento => ({
                        id: documento.id,
                        ...documento.data()
                    })).sort((a, b) =>
                        a.nombre.localeCompare(b.nombre)
                    );

                    this.estadoSincronizacion = "Datos sincronizados con Firebase";
                    this.errorSincronizacion = false;

                    this.$nextTick(() => {
                        if (this.alumnoSeleccionado) {
                            this.generarQR();
                        }
                    });
                },

                error => {
                    console.error(error);
                    this.mensaje = error.message;
                    this.estadoSincronizacion = "Error al cargar alumnos";
                    this.errorSincronizacion = true;
                }
            );
        },

        // ESCUCHAR ASISTENCIAS EN TIEMPO REAL
        escucharAsistencias() {
            this.cancelarAsistencias = onSnapshot(
                collection(db, "asistencias"),

                snapshot => {
                    this.asistencias = snapshot.docs.map(documento => ({
                        id: documento.id,
                        ...documento.data()
                    }));

                    this.asistencias.sort((a, b) =>
                        (b.creadoEn?.seconds || 0) -
                        (a.creadoEn?.seconds || 0)
                    );

                    this.estadoSincronizacion = "Datos sincronizados con Firebase";
                    this.errorSincronizacion = false;
                },

                error => {
                    console.error(error);
                    this.mensaje = error.message;
                    this.estadoSincronizacion = "Error al cargar asistencias";
                    this.errorSincronizacion = true;
                }
            );
        },

        // REGISTRAR ALUMNO
        async registrarAlumno() {
            const nombre = this.nombre.trim();
            const grupo = this.grupo.trim();

            if (!nombre || !grupo) {
                this.mensaje = "Escribe el nombre y el grupo.";
                return;
            }

            const existe = this.alumnos.some(alumno =>
                alumno.nombre.toLowerCase() === nombre.toLowerCase() &&
                String(alumno.grupo).toLowerCase() === grupo.toLowerCase()
            );

            if (existe) {
                this.mensaje = "Este alumno ya está registrado en ese grupo.";
                return;
            }

            try {
                this.cargando = true;

                await addDoc(collection(db, "alumnos"), {
                    nombre,
                    grupo,
                    creadoEn: serverTimestamp()
                });

                this.nombre = "";
                this.grupo = "";
                this.mensaje = "Alumno registrado correctamente.";

            } catch (error) {
                console.error(error);
                this.mensaje = "Error al registrar: " + error.message;
            } finally {
                this.cargando = false;
            }
        },

        // ELIMINAR ALUMNO
        async eliminarAlumno(id) {
            if (!confirm("¿Deseas eliminar este alumno?")) return;

            try {
                await deleteDoc(doc(db, "alumnos", String(id)));

                if (String(this.alumnoSeleccionado) === String(id)) {
                    this.alumnoSeleccionado = "";
                    this.generarQR();
                }

                this.mensaje = "Alumno eliminado correctamente.";

            } catch (error) {
                console.error(error);
                this.mensaje = "Error al eliminar: " + error.message;
            }
        },

        // GENERAR QR DEL ALUMNO
        generarQR() {
            const contenedor = document.getElementById("codigoQR");

            if (!contenedor) return;

            contenedor.innerHTML = "";

            if (!this.alumnoSeleccionado) return;

            new QRCode(contenedor, {
                text: String(this.alumnoSeleccionado),
                width: 180,
                height: 180,
                correctLevel: QRCode.CorrectLevel.H
            });
        },

        // GENERAR QR DE ACCESO A LA PÁGINA
        generarQRPagina() {
            const contenedor = document.getElementById("qrPagina");

            if (!contenedor) return;

            contenedor.innerHTML = "";

            const direccion = window.location.href.split("#")[0];

            new QRCode(contenedor, {
                text: direccion,
                width: 220,
                height: 220,
                correctLevel: QRCode.CorrectLevel.H
            });

            this.mensaje = "Código QR de acceso generado correctamente.";
        },

        // REGISTRAR ASISTENCIA
        async registrarAsistencia(codigo) {
            try {
                const alumnoId = String(codigo).trim();

                const referencia = doc(db, "alumnos", alumnoId);
                const documento = await getDoc(referencia);

                if (!documento.exists()) {
                    this.mensaje = "El QR no corresponde a un alumno registrado.";
                    return;
                }

                const alumno = documento.data();

                const ahora = new Date();

                await addDoc(collection(db, "asistencias"), {
                    alumnoId,
                    nombre: alumno.nombre,
                    grupo: alumno.grupo,
                    fecha: ahora.toLocaleDateString("es-MX"),
                    hora: ahora.toLocaleTimeString("es-MX"),
                    atendido: false,
                    creadoEn: serverTimestamp()
                });

                this.mensaje = "Asistencia registrada correctamente.";

            } catch (error) {
                console.error(error);
                this.mensaje = "Error al registrar asistencia: " + error.message;
            }
        },

        // MARCAR COMO ATENDIDO
        async marcarAtendido(id) {
            const asistencia = this.asistencias.find(
                elemento => elemento.id === id
            );

            if (!asistencia || asistencia.atendido) return;

            try {
                await updateDoc(doc(db, "asistencias", String(id)), {
                    atendido: true
                });

                this.mensaje = `${asistencia.nombre} ya fue atendido.`;

            } catch (error) {
                console.error(error);
                this.mensaje = "Error al actualizar: " + error.message;
            }
        },

        // INICIAR ESCÁNER
        async iniciarEscaner() {
            if (this.scanner || this.iniciandoEscaner) return;

            if (!window.isSecureContext) {
                this.mensaje = "La cámara necesita HTTPS o localhost.";
                return;
            }

            if (typeof Html5Qrcode === "undefined") {
                this.mensaje = "No se pudo cargar el escáner QR.";
                return;
            }

            this.iniciandoEscaner = true;

            try {
                const scanner = new Html5Qrcode("reader");
                this.scanner = scanner;

                await scanner.start(
                    { facingMode: "environment" },
                    {
                        fps: 10,
                        qrbox: 250
                    },

                    async codigo => {
                        if (this.scanner !== scanner) return;

                        await this.detenerEscaner();
                        await this.registrarAsistencia(codigo);
                    },

                    () => {}
                );

                this.mensaje = "Cámara activada. Escanea el QR.";

            } catch (error) {
                console.error(error);

                if (this.scanner) {
                    try {
                        await this.scanner.clear();
                    } catch {}
                }

                this.scanner = null;
                this.mensaje = "Error al iniciar cámara: " + error.message;

            } finally {
                this.iniciandoEscaner = false;
            }
        },

        // DETENER ESCÁNER
        async detenerEscaner() {
            if (!this.scanner) return;

            const scanner = this.scanner;
            this.scanner = null;

            try {
                if (scanner.isScanning) {
                    await scanner.stop();
                }

                await scanner.clear();
                this.mensaje = "Cámara detenida.";

            } catch (error) {
                console.error(error);
            }
        }
    }

}).mount("#app");