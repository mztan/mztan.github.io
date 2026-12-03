/* Horizontal app-output traversal between observed submenu boundaries, independent of MenuTrials. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.SurfaceInputsMenuHorizontal=api;})(typeof window==='undefined'?null:window,function(){
'use strict';
const finite=n=>typeof n==='number'&&Number.isFinite(n);
class MenuHorizontalTravel {
    constructor(width,depth,boundaries=null){
        if(!finite(width)||width<=0||![3,5].includes(depth))throw new Error('Invalid menu horizontal geometry.');
        this.width=width;this.depth=depth;this.left=width/5;this.right=(depth-1)*width/5;
        this.minimum=this.right-this.left;this.boundaries=boundaries;
        if(boundaries&&(!['first','last'].every(key=>boundaries[key]&&finite(boundaries[key].top)&&finite(boundaries[key].bottom)&&boundaries[key].bottom>boundaries[key].top)))throw new Error('Invalid submenu boundaries.');
        this.actual=0;this.started=false;this.finished=false;this.previous=null;this.reason=null;this.lastTime=null;
    }
    invalidate(reason){if(this.finished)return;if(!this.reason)this.reason=reason;this.previous=null;}
    discontinuity(reason){if(this.finished)return;if(this.started)this.invalidate(reason);else this.previous=null;}
    geometry(width){if(this.finished)return;if(width!==this.width)this.invalidate('geometry_changed');}
    visibility(levels){if(this.previous)this.previous.levels=levels;}
    anchor(x,time,levels,y=0){
        if(this.finished||this.reason||this.started)return;
        if(!finite(x)||!finite(y)||!finite(time)||x>this.left){this.invalidate('invalid_release_anchor');return;}
        if(this.lastTime!==null&&time<this.lastTime){this.invalidate('stale_time');return;}
        // An observed mouse release in the root is a cursor point, not measured traversal.
        this.lastTime=time;this.previous={x,y,time,levels};
    }
    sample(x,time,levels,y=0){
        if(this.finished||this.reason)return;
        if(!finite(x)||!finite(y)||!finite(time)){this.invalidate('invalid_sample');return;}
        if(this.lastTime!==null&&time<this.lastTime){this.invalidate('stale_time');return;}
        this.lastTime=time;
        const previous=this.previous;this.previous={x,y,time,levels};
        if(!previous){
            const insideFirst=this.boundaries?x>=this.left&&x<this.left*2&&y>=this.boundaries.first.top&&y<this.boundaries.first.bottom:x>this.left;
            if(levels>=2&&insideFirst)this.invalidate('missing_first_crossing');
            return;
        }
        if(previous.levels<2||levels<2){this.discontinuity('closed_menu_coverage');this.previous={x,y,time,levels};return;}
        if(!this.started){
            // Enter from the top-menu side, not from an already-inside first sample.
            if(previous.x<=this.left&&x>this.left){
                if(!this.crossingInside(previous,{x,y},this.left,'first'))return;
                this.started=true;
            }
            else return;
        }
        const clipped=n=>Math.max(this.left,Math.min(this.right,n));
        this.actual+=Math.abs(clipped(x)-clipped(previous.x));
        if(previous.x<this.right&&x>=this.right&&levels>=this.depth&&previous.levels>=this.depth&&this.crossingInside(previous,{x,y},this.right,'last'))this.finished=true;
    }
    crossingInside(a,b,x,key){
        if(!this.boundaries)return true;
        const at=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x),range=this.boundaries[key];
        return finite(at)&&at>=range.top&&at<range.bottom;
    }
    metrics(){
        const valid=this.finished&&!this.reason&&this.actual>=this.minimum;
        // No clamping or measured-zero substitution can create successful coverage.
        return {
            stp_menu_horizontal_actual_distance_px:valid?this.actual:null,
            stp_menu_horizontal_minimum_distance_px:this.minimum,
            stp_menu_horizontal_path_efficiency:valid?this.minimum/this.actual:null,
            stp_menu_horizontal_trace_valid:valid,
            stp_menu_horizontal_unavailable_reason:valid?null:this.reason||(!this.started?'missing_first_crossing':'missing_final_crossing')
        };
    }
}
return{MenuHorizontalTravel};
});
