import { Color, MeshPhysicalMaterial, ShaderChunk } from 'three';

export const NOISE = /* glsl */ `
float nH(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float nN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(nH(i),nH(i+vec3(1,0,0)),f.x),mix(nH(i+vec3(0,1,0)),nH(i+vec3(1,1,0)),f.x),f.y),mix(mix(nH(i+vec3(0,0,1)),nH(i+vec3(1,0,1)),f.x),mix(nH(i+vec3(0,1,1)),nH(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bumped(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),a=cross(dy,n),b=cross(n,dx);float d=dot(dx,a);return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b));}`;

/**
 * Skin, cloth, wool, rubber, hair and straw in one material, worked out per pixel from where a
 * point sits on the body, the way the truck's paint and rust are.
 */
export function folk(neat: boolean) {
  const m = new MeshPhysicalMaterial({ roughness: 0.8, sheen: 1, sheenRoughness: 0.6, sheenColor: new Color('#ffffff'), clearcoat: 1, clearcoatRoughness: 0.3 });
  m.customProgramCacheKey = () => `folk-${neat}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; attribute vec2 aKind; varying vec4 vTint; varying vec2 vKind; varying vec3 vRest; varying vec2 vCloth;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint=aTint; vKind=aKind; vRest=position; vCloth=uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vTint; varying vec2 vKind; varying vec3 vRest; varying vec2 vCloth;\n#define NEAT ${neat ? 1 : 0}\n#define IS(k) (abs(vKind.x-float(k))<.5)\n#define PR(k) (abs(vKind.y-float(k))<.5)`)
      .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${NOISE}\nfloat gH=0.,gSkin=0.;`)
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 P=vRest; vec2 C=vCloth; float px=length(fwidth(P))+1e-6, ao=vTint.a;
        vec3 base=pow(vTint.rgb,vec3(2.2)); float rough=.85, sheen=0., coat=0.; gH=0.;
        float n1=nN(P*24.), n2=nN(P*90.+4.);
        float far=smoothstep(.0035,.0009,px);
        if(PR(1)){ float t=fract(C.y/.034); base=mix(base,pow(vec3(.80,.36,.22),vec3(1.6)),smoothstep(.5,.53,t)*smoothstep(1.,.97,t)); }
        if(PR(2)){ vec2 q=C/.03; q.x+=mod(floor(q.y),2.)*.5; q=abs(fract(q)-.5)*.03; float w=.0013+.0006*n2; float k=max(step(q.x,w)*step(q.y,.006),step(q.y,w)*step(q.x,.006)); base=mix(base,vec3(.72,.64,.68),k*.85*smoothstep(.006,.002,px)); }
        if(PR(3)){ vec2 q=C/.021; q.x+=mod(floor(q.y),2.)*.5; float k=length(fract(q)-.5)*.021; base=mix(base,vec3(.80,.78,.72),smoothstep(.0050,.0044,k)); }
        if(PR(4)){ // Paint: flicked, dripped and wiped on over the years
          for(int i=0;i<4;i++){ float f=float(i); vec3 q=P*(30.+f*9.)+f*17.; float v=nN(q)*.7+nN(q*3.1)*.3, k=smoothstep(.735,.75,v)*smoothstep(.42,.6,nN(P*5.+f*3.)+ (P.z>0.?.08:-.2));
            vec3 pc=i==0?vec3(.62,.07,.035):i==1?vec3(.80,.45,.05):i==2?vec3(.03,.18,.40):vec3(.78,.72,.60); base=mix(base,pc,k*.92); rough=mix(rough,.5,k); gH+=k*.0006; } }
        if(PR(5)){ vec2 q=C/.09; float t=abs(fract(q.y)-.5); float z=abs(fract(q.x)-.5); base=mix(base,vec3(.85,.80,.70),step(abs(t*2.-z*2.),.16)*step(.3,fract(q.y))); }
        if(PR(6)){ base*=.86+.28*step(.62,nN(P*140.)); }
        if(PR(7)){ float t=fract(C.y/.058); base=mix(base,vec3(.20,.27,.36),smoothstep(.56,.575,t)*smoothstep(1.,.985,t)); }
        if(PR(8)){ vec2 q=step(.5,fract(C/.042)); base*=mix(1.18,.62,(q.x+q.y)*.5)*vec3(1.02,.99,1.); }
        vec3 dyed=base;
        if(IS(0)){ gSkin=1.;
          float pore=nN(P*620.)*.6+nN(P*1250.)*.4; rough=.50+n1*.12-.06*n2; gH+=(pore*.00022+nN(P*260.)*.00016)*far; base*=.93+.1*nN(P*180.)*far+.04*n1;
        } else if(IS(1)){
          sheen=.35; rough=.93; vec2 q=C*vec2(1.,1.)/.0021; float w=sin(q.x*6.283)*sin(q.y*6.283);
          float v=nN(P*vec3(380.,60.,380.))*.5+nN(P*vec3(60.,380.,60.))*.5; gH+=(v*.0005+w*.00006)*far; base*=.88+.24*v*far+.12*n1*(1.-far);
          base*=.90+.18*nN(P*7.); base=mix(base,base*1.35+.02,smoothstep(.55,.85,n2)*.18);
        } else if(IS(2)){
          sheen=.6; rough=.96; float w=.0068, h=.0056; vec2 q=vec2(C.x/w,C.y/h); float sx=fract(q.x)-.5; q.y+=abs(sx)*1.5; float sy=fract(q.y)-.5;
          float st=sqrt(max(0.,1.-pow(abs(abs(sx)-.25)*3.4,2.)))*(1.-pow(abs(sy)*1.75,2.)); float keep=smoothstep(w*.55,w*.16,px); gH+=st*w*.26*keep; base*=mix(.86,.52+.56*clamp(st,0.,1.),keep);
          float fz=nN(P*vec3(420.)); gH+=fz*.0004*far; base*=.92+.16*fz;
        } else if(IS(3)){
          rough=.42+.2*n1; coat=.25; gH+=nN(P*130.)*.0004*far; float sc=smoothstep(.62,.8,nN(P*vec3(18.,70.,18.)))*smoothstep(.5,.7,n1); base*=.92+.14*nN(P*11.); base=mix(base,base*1.4+.03,sc*.35); rough+=sc*.2; base*=mix(1.,.72,smoothstep(.65,.9,nN(P*vec3(40.,14.,40.)+9.))*.6);
        } else if(IS(4)){
          rough=.55; sheen=.25; float st=nN(P*vec3(520.,38.,520.))*.6+nN(P*vec3(1100.,70.,1100.))*.4; gH+=st*.0007*far; base*=mix(.95,.62+.72*st,far);
        } else if(IS(5)){ rough=.5+.25*n1; coat=.2; gH+=nN(P*240.)*.00025*far; base*=.88+.22*nN(P*vec3(90.,20.,90.)); }
        else if(IS(6)){ rough=.8; float f=nN(P*vec3(420.,420.,60.)); base*=.72+.5*f; gH+=f*.0005*far; }
        else if(IS(7)){ rough=.36; coat=.35; float d=length(fract(P*330.)-.5); gH-=smoothstep(.34,.1,d)*.00035*far; }
        else if(IS(8)){ rough=.32; }
        #if NEAT
        base=mix(dyed,base,.34); gH*=.42; // clean surfaces: just enough grain to say what it's made of
        #endif
        float occ=mix(${neat ? '.34' : '.22'},1.,smoothstep(0.,.95,ao));
        // Shade inside skin stays warm, never grey
        base*=gSkin>.5?mix(vec3(.62,.30,.22),vec3(1.),occ):vec3(occ);
        diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=IS(8)?.85:0.;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumped(normal,gH);')
      .replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal=normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=coat; material.sheenColor=mix(vec3(.1),base,.75)*sheen; material.specularF90*=mix(.45,1.,ao);')
      // Light bleeds a little way round the turn of skin, red furthest
      .replace('#include <lights_physical_pars_fragment>', ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'float dn=dot(geometryNormal,directLight.direction); vec3 irradiance = mix(vec3(dotNL),clamp((vec3(dn)+vec3(.34,.13,.08))/vec3(1.34,1.13,1.08),0.,1.),gSkin) * directLight.color;'));
  };
  return m;
}
