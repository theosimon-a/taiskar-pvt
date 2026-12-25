/* Thin Rave adapter. The caller keeps ownership of the window, director,
 * session pause, HUD root, wallet and writer. No global handlers installed. */
(function(root){
  'use strict';
  const F=root.PVT_RAVE_FILM,G=root.PVT_RAVE_FILM_FPV,U=root.PVT_RAVE_FILM_UI;
  function create(io){
    const film=F.create(io),state=io.context;
    let pointer=null,office=null,overlay=null;
    function blur(){pointer=null;film.blur();}
    function refresh(){office?.update();overlay?.update();}
    function mount(kind,element){
      if(kind==='office'){
        office?.dispose();
        office=element?U.mount(element,kind,film,state,io.afterAction):null;
      }else if(kind==='flight'){
        overlay?.dispose();
        overlay=element?U.mount(element,kind,film,state,io.afterAction):null;
      }
    }
    function camera(req){
      const shot=film.frame(req);
      if(!film.owns())pointer=null;
      if(shot)io.detached?.(req,shot);
      overlay?.update();
      return shot;
    }
    function world(builder,opt){
      G.draw(builder,film.status(),state(),opt);
    }
    function hit(ray){
      return G.hit(state(),film.status(),ray);
    }
    function click(ray){
      if(!hit(ray))return false;
      return clickDrone();
    }
    function clickDrone(){
      const ok=film.click('film-maker-drone');
      if(ok)refresh();
      return ok;
    }
    // Return true to consume at the session owner, before HUD and operator.
    // Key release must reach this handler even outside the overlay.
    function key(e,down=true){
      if(!down){film.key(e,false);return false;}
      const c=state();
      if(c.frozen||!film.owns())return false;
      if(e.target?.closest?.('button[data-film]')&&e.code==='Escape')return film.key(e);
      if(e.isComposing||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||
         e.target?.isContentEditable||e.target?.closest?.('input,select,textarea,button,[contenteditable]')){
        blur();return false;
      }
      if(e.code==='Tab')return false;
      if(film.key(e))return true;
      // Preserve window and assistive shortcuts. Prevent E/Q, map and player
      // actions from leaking to the operator while the drone owns navigation.
      return /^(Key[A-Z]|Digit\d|Arrow\w+|Numpad\w+|Space|Enter)$/.test(e.code);
    }
    function point(type,e){
      if(type==='cancel'||type==='up'){
        if(pointer?.id!==e.pointerId)return false;
        pointer=null;return true;
      }
      if(!film.owns()||state().frozen){pointer=null;return false;}
      if(type==='down'){
        if(e.button!==0||e.isPrimary===false||e.target?.closest?.('button,input,select,textarea,.fm-strip'))return false;
        pointer={id:e.pointerId,x:e.clientX,y:e.clientY};return true;
      }
      if(type!=='move'||pointer?.id!==e.pointerId)return false;
      film.drag(e.clientX-pointer.x,e.clientY-pointer.y);
      pointer.x=e.clientX;pointer.y=e.clientY;return true;
    }
    return Object.freeze({css:U.css,mount,refresh,blur,camera,world,hit,click,clickDrone,key,point,
      owns:film.owns,status:film.status,
      dispose(){blur();mount('flight',null);mount('office',null);if(film.owns())io.claim(false);}});
  }
  root.PVT_RAVE_FILM_HOST=Object.freeze({create});
})(globalThis);
