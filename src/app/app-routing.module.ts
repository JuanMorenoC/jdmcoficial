import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { InicioComponent } from './pages/inicio/inicio.component';
import { SobreMiComponent } from './pages/sobre-mi/sobre-mi.component';
import { ProyectosComponent } from './pages/proyectos/proyectos.component';
import { ContactoComponent } from './pages/contacto/contacto.component';
import { CvComponent } from './pages/cv/cv.component';
import { SegmentacionRfmComponent } from './components/proyectos-reales/segmentacion-rfm/segmentacion-rfm.component';
import { NeuroevolutionComponent } from './components/proyectos-reales/neuroevolution/neuroevolution.component';
import { ProyectosAcademicosComponent } from './components/proyectos-academicos/proyectos-academicos.component';
import { ProyectosRealesComponent } from './components/proyectos-reales/proyectos-reales.component';

const routes: Routes = [
  { path: '', component: InicioComponent },
  { path: 'sobre-mi', component: SobreMiComponent },
  { path: 'proyectos', component: ProyectosComponent },
  { path: 'contacto', component: ContactoComponent },
  { path: 'cv', component: CvComponent },
  { path: 'segmentacion-rfm', component: SegmentacionRfmComponent },
  { path: 'neuroevolution', component: NeuroevolutionComponent },
  { path: 'proyectos/academicos', component: ProyectosAcademicosComponent },
  { path: 'proyectos/reales', component: ProyectosRealesComponent },
  { path: '**', redirectTo: '' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { useHash: true })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
