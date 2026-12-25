package dev.daybook.pocket;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** A4 report with a repeated header and variable row heights for long names and notes. */
final class ReportPdf {
    private static final int INK=0xff18372e, MUTED=0xff536960, DARK=0xff104f40, GREEN=0xff137356,
        RUST=0xffa04428, WHITE=0xffffffff, LINE=0xffe4e9e3, LIGHT=0xfff1f6f1;
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final PdfDocument doc=new PdfDocument();
    private final JSONObject report;
    private PdfDocument.Page page;
    private Canvas c;
    private int index=0;
    private float y=0;
    private ReportPdf(JSONObject report){this.report=report;}
    static void create(JSONObject report,OutputStream out)throws Exception{
        ReportPdf pdf=new ReportPdf(report);
        try{
            pdf.draw();pdf.finish();pdf.doc.writeTo(out);
        }finally{
            if(pdf.page!=null)pdf.finish();
            pdf.doc.close();
        }
    }
    private void style(int color,float size,boolean bold){
        paint.setColor(color);paint.setTextSize(size);
        paint.setTypeface(bold?Typeface.DEFAULT_BOLD:Typeface.DEFAULT);
    }
    private void text(String s,float x,float top,float width,float size,int color,boolean bold,boolean right){
        style(color,size,bold);
        float n=paint.measureText(s);
        if(n>width&&n>0)paint.setTextSize(size*width/n);
        if(right)x+=width-paint.measureText(s);
        c.drawText(s,x,top,paint);
    }
    private void shape(float left,float top,float right,float bottom,int color){
        paint.setColor(color);c.drawRect(left,top,right,bottom,paint);
    }
    private List<String> wrap(String value,float width,float size,boolean bold){
        style(INK,size,bold);
        List<String> lines=new ArrayList<>();
        String s=value.replaceAll("\\s+"," ").trim();
        while(!s.isEmpty()){
            int n=Math.max(1,paint.breakText(s,true,width,null));
            if(n<s.length()){
                int space=s.lastIndexOf(' ',n);
                if(space>n/2)n=space;
            }
            lines.add(s.substring(0,n).trim());
            s=s.substring(n).trim();
        }
        return lines;
    }
    private void finish(){
        if(page==null)return;
        shape(34,799,561,800,LINE);
        text("Daybook    /    Personal records    ·    INR",34,816,345,8,MUTED,false,false);
        text("Page "+index,430,816,131,8,MUTED,false,true);
        doc.finishPage(page);page=null;
    }
    private void start(){
        finish();
        page=doc.startPage(new PdfDocument.PageInfo.Builder(595,842,++index).create());
        c=page.getCanvas();
        shape(34,30,40,55,GREEN);
        text("Daybook",49,49,144,19,DARK,true,false);
        text("Generated "+report.optString("generated"),350,48,211,9,MUTED,false,true);
        y=77;
        for(String line:wrap(report.optString("subtitle"),527,12,true)){
            text(line,34,y,527,12,INK,true,false);y+=16;
        }
        y+=7;
    }
    private void table(){
        shape(34,y,561,y+23,LIGHT);
        String[] names={"Date","Name / note","Book / category","Method","Amount"};
        int[] left={40,111,278,386,455};
        for(int i=0;i<5;i++)text(names[i],left[i],y+15,i==4?99:100,8,MUTED,true,i==4);
        y+=23;
    }
    private void draw()throws Exception{
        start();
        shape(34,y,561,y+60,DARK);
        String[] labels={"Received","Expenses","Net cash flow"};
        String[] keys={"received","spent","net"};
        for(int i=0;i<3;i++){
            text(labels[i],48+i*174,y+19,152,9,0xffd1e9d6,false,false);
            text(report.getString(keys[i]),48+i*174,y+42,152,16,WHITE,true,false);
        }
        y+=84;
        JSONArray categories=report.getJSONArray("categories");
        if(categories.length()>0){
            text("Expense breakdown",34,y,300,12,INK,true,false);y+=9;
            for(int i=0;i<categories.length();i+=2){
                if(y+22>785){start();text("Expense breakdown (continued)",34,y+9,300,11,INK,true,false);y+=21;}
                for(int col=0;col<2&&i+col<categories.length();col++){
                    JSONArray cat=categories.getJSONArray(i+col);
                    int x=34+col*270;
                    shape(x,y+8,x+4,y+12,GREEN);
                    text(cat.getString(0),x+11,y+13,148,9,INK,false,false);
                    text(cat.getString(1),x+162,y+13,90,9,INK,true,true);
                }
                y+=19;
            }
            y+=16;
        }
        JSONArray rows=report.getJSONArray("rows");
        if(y+95>785)start();
        text("Transactions ("+rows.length()+")",34,y,350,12,INK,true,false);
        y+=10;table();
        for(int i=0;i<rows.length();i++){
            JSONArray r=rows.getJSONArray(i);
            List<String> name=wrap(r.getString(2),158,9,true),notes=wrap(r.getString(3),158,8,false);
            List<String> category=wrap(r.getString(5),99,8,false),method=wrap(r.getString(6),66,8,false);
            int count=Math.max(Math.max(2,name.size()+notes.size()),Math.max(1+category.size(),method.size()));
            float height=count*11+14;
            if(y+height>788){start();table();}
            float top=y+15;
            text(r.getString(0),40,top,65,8,INK,true,false);
            text(r.getString(1),40,top+11,65,8,MUTED,false,false);
            int j=0;
            for(String s:name)text(s,111,top+11*j++,158,9,INK,true,false);
            for(String s:notes)text(s,111,top+11*j++,158,8,MUTED,false,false);
            text(r.getString(4),278,top,99,9,INK,true,false);
            j=1;for(String s:category)text(s,278,top+11*j++,99,8,MUTED,false,false);
            j=0;for(String s:method)text(s,386,top+11*j++,66,8,INK,false,false);
            String kind=r.getString(7);
            int col=kind.equals("Received")?GREEN:kind.equals("Expense")?RUST:INK;
            text(r.getString(8),455,top,99,9,col,true,true);
            text(kind,455,top+11,99,8,MUTED,false,true);
            y+=height;shape(34,y-.6f,561,y,LINE);
        }
        if(y+27>790)start();
        text("Internal transfers do not affect received, expenses or net cash flow.",35,y+21,525,8,MUTED,false,false);
    }
}
