import { Component } from '@angular/core';
import { Proyecto } from '../../model/proyecto';

@Component({
  selector: 'app-proyectos-reales',
  standalone: false,
  templateUrl: './proyectos-reales.component.html',
  styleUrl: './proyectos-reales.component.scss',
})
export class ProyectosRealesComponent {
  proyectos: Proyecto[] = [
    {
      nombre:
        'SEGMENTACIÓN ESTRATÉGICA DE CLIENTES EN E-COMMERCE MEDIANTE RFM Y K-MEANS',
      descripcion:
        'Análisis integral de más de 800,000 transacciones para clusterizar la base de clientes en segmentos de valor (VIP, Leales, En Riesgo e Inactivos). Se implementaron transformaciones logarítmicas, estandarización de datos y el algoritmo K-Means validado mediante el método del codo. El dashboard permite consultar las métricas consolidadas y explorar el comportamiento de compra.',
      tecnologias: [
        'Python',
        'Pandas',
        'Scikit-Learn',
        'K-Means',
        'RFM',
        'Angular',
      ],
      repositorio: 'https://github.com/JuanMorenoC/online_retail.git',
      demo: '/segmentacion-rfm',
    },
    {
      nombre: 'Simulación Autonoma',
      descripcion:
        'Videojuego sobre simulación autonoma de agentes que por medio de redesneuronales toman ciertos comportamientos',
      tecnologias: ['Typescript', 'Redes Neuronales', 'Angular'],
      repositorio: 'https://github.com/JuanMorenoC/online_retail.git',
      demo: '/neuroevolution',
    },
  ];
}
